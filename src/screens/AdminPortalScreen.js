import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiService } from '../services/ApiService';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Animated, Alert } from 'react-native';
import { Modal, TextInput } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';

export default function AdminPortalScreen({ navigation }) {
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectCampaignId, setRejectCampaignId] = useState(null);
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promoteUserId, setPromoteUserId] = useState(null);
  const [promoteUserName, setPromoteUserName] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteCampaignId, setDeleteCampaignId] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [allCampaigns, setAllCampaigns] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('pending-campaigns');
  const [role, setRole] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);

  // Animation values
  const fadeAnim = useState(new Animated.Value(0))[0];
  const slideAnim = useState(new Animated.Value(50))[0];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    const checkRoleAndFetchData = async () => {
      const userRole = await AsyncStorage.getItem('userRole');
      setRole(userRole);
      if (userRole !== 'admin') {
        setAccessDenied(true);
        setTimeout(() => {
          navigation.replace('UserInterface');
        }, 2000);
        return;
      }
      setLoading(true);
      try {
        const allCampaignsData = await ApiService.listCampaigns();
        setAllCampaigns(allCampaignsData);
        
        const pendingCampaigns = await ApiService.listCampaigns('pending');
        setCampaigns(pendingCampaigns);
        
        const allUsers = await ApiService.getAllUsers();
        setUsers(allUsers);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    checkRoleAndFetchData();
  }, []);

  const handleApprove = async (id) => {
    setLoading(true);
    try {
      await ApiService.approveCampaign(id);
      const pendingCampaigns = await ApiService.listCampaigns('pending');
      setCampaigns(pendingCampaigns);
      const allCampaignsData = await ApiService.listCampaigns();
      setAllCampaigns(allCampaignsData);
    } catch (error) {
      console.error('Approve error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = (id) => {
    setRejectCampaignId(id);
    setShowRejectModal(true);
  };

  const submitReject = async () => {
    if (!rejectCampaignId) return;
    setLoading(true);
    try {
      await ApiService.rejectCampaign(rejectCampaignId, rejectReason || 'Not approved by admin');
      setShowRejectModal(false);
      setRejectReason('');
      setRejectCampaignId(null);
      const pendingCampaigns = await ApiService.listCampaigns('pending');
      setCampaigns(pendingCampaigns);
      const allCampaignsData = await ApiService.listCampaigns();
      setAllCampaigns(allCampaignsData);
    } catch (error) {
      console.error('Reject error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!id) return;
    setLoading(true);
      try {
        console.log('[AdminPortal] Deleting campaign id=', id);
        const res = await ApiService.deleteCampaign(id);
        console.log('[AdminPortal] delete response=', res);
        // Re-fetch lists from server to ensure consistency
        try {
          const pendingCampaigns = await ApiService.listCampaigns('pending');
          const allCampaignsData = await ApiService.listCampaigns();
          console.log('[AdminPortal] refreshed pending count=', pendingCampaigns.length, 'all count=', allCampaignsData.length);
          // Ensure any lingering objects with different id field are removed
          const normalizedPending = pendingCampaigns.filter(c => !(c._id === id || c.id === id));
          const normalizedAll = allCampaignsData.filter(c => !(c._id === id || c.id === id));
          setCampaigns(normalizedPending);
          setAllCampaigns(normalizedAll);
        } catch (refreshErr) {
          // If re-fetch fails, at least remove locally (support both id formats)
          setAllCampaigns(prev => prev.filter(c => !(c._id === id || c.id === id)));
          setCampaigns(prev => prev.filter(c => !(c._id === id || c.id === id)));
          console.error('Error refreshing lists after delete:', refreshErr);
        }
        Alert.alert('Deleted', 'Campaign deleted successfully');
    } catch (error) {
      console.error('Delete error:', error);
      const status = error?.response?.status;
      const data = error?.response?.data;
      console.error('[AdminPortal] delete error response status=', status, 'data=', data);
      const msg = (data && data.message) || (data && JSON.stringify(data)) || 'Could not delete campaign. Please try again.';
      Alert.alert('Delete failed', `Status: ${status || 'unknown'}\n${msg}`);
    } finally {
      setLoading(false);
      setShowDeleteModal(false);
      setDeleteCampaignId(null);
    }
  };

  const promptDelete = (id) => {
    setDeleteCampaignId(id);
    setShowDeleteModal(true);
  };

  const handleUserStatus = async (userId, currentStatus) => {
    const newStatus = currentStatus === 'active' ? 'restricted' : 'active';
    setLoading(true);
    try {
      await ApiService.updateUserStatus(userId, newStatus);
      const allUsers = await ApiService.getAllUsers();
      setUsers(allUsers);
    } catch (error) {
      console.error('Update user status error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePromoteToAdmin = (userId, userName) => {
    setPromoteUserId(userId);
    setPromoteUserName(userName);
    setShowPromoteModal(true);
  };

  const confirmPromoteToAdmin = async () => {
    if (!promoteUserId) return;
    setLoading(true);
    try {
      await ApiService.updateUserRole(promoteUserId, 'admin');
      setShowPromoteModal(false);
      setPromoteUserId(null);
      setPromoteUserName('');
      const allUsers = await ApiService.getAllUsers();
      setUsers(allUsers);
    } catch (error) {
      console.error('Promote to admin error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (accessDenied) {
    return (
      <LinearGradient colors={["#14b8a6", "#2563eb"]} style={styles.background}>
        <Animated.View style={[styles.accessDeniedContainer, { opacity: fadeAnim }]}>
          <View style={styles.accessDeniedCard}>
            <Ionicons name="lock-closed" size={64} color="#ef4444" />
            <Text style={styles.accessDeniedTitle}>Access Denied</Text>
            <Text style={styles.accessDeniedText}>You do not have permission to view this page.</Text>
          </View>
        </Animated.View>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.wrapper}>
      <LinearGradient colors={["#14b8a6", "#2563eb"]} style={styles.background}>
        {/* Animated Blobs Background */}
        <View style={styles.blobContainer}>
          <Animated.View style={[styles.blob, styles.blob1]} />
          <Animated.View style={[styles.blob, styles.blob2]} />
          <Animated.View style={[styles.blob, styles.blob3]} />
        </View>

        <ScrollView contentContainerStyle={styles.container}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            {/* Header */}
            <View style={styles.headerContainer}>
              <LinearGradient
                colors={['rgba(255,255,255,0.25)', 'rgba(255,255,255,0.1)']}
                style={styles.headerCard}
              >
                <Ionicons name="shield-checkmark" size={40} color="#fff" />
                <Text style={styles.heading}>Admin Portal</Text>
                <Text style={styles.subheading}>Manage campaigns and users</Text>
              </LinearGradient>
            </View>

            {/* Tab Bar */}
            <View style={styles.tabBarContainer}>
              <LinearGradient
                colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
                style={styles.tabBar}
              >
                <TouchableOpacity 
                  onPress={() => setTab('all-campaigns')} 
                  style={[styles.tab, tab === 'all-campaigns' && styles.activeTab]}
                  activeOpacity={0.7}
                >
                  {tab === 'all-campaigns' && (
                    <LinearGradient
                      colors={['#8b5cf6', '#ec4899']}
                      style={styles.activeTabGradient}
                    />
                  )}
                  <Ionicons name="albums" size={20} color="#fff" style={styles.tabIcon} />
                  <Text style={styles.tabText}>All Campaigns</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={() => setTab('pending-campaigns')} 
                  style={[styles.tab, tab === 'pending-campaigns' && styles.activeTab]}
                  activeOpacity={0.7}
                >
                  {tab === 'pending-campaigns' && (
                    <LinearGradient
                      colors={['#8b5cf6', '#ec4899']}
                      style={styles.activeTabGradient}
                    />
                  )}
                  <Ionicons name="time" size={20} color="#fff" style={styles.tabIcon} />
                  <Text style={styles.tabText}>Pending</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={() => setTab('users')} 
                  style={[styles.tab, tab === 'users' && styles.activeTab]}
                  activeOpacity={0.7}
                >
                  {tab === 'users' && (
                    <LinearGradient
                      colors={['#8b5cf6', '#ec4899']}
                      style={styles.activeTabGradient}
                    />
                  )}
                  <MaterialIcons name="people" size={20} color="#fff" style={styles.tabIcon} />
                  <Text style={styles.tabText}>Users</Text>
                </TouchableOpacity>
              </LinearGradient>
            </View>

            {/* Content */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#fff" />
                <Text style={styles.loadingText}>Loading...</Text>
              </View>
            ) : tab === 'all-campaigns' ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>All Campaigns</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{allCampaigns.length}</Text>
                  </View>
                </View>
                {allCampaigns.map(c => (
                  <LinearGradient
                    key={c._id}
                    colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.85)']}
                    style={styles.card}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardTitle}>{c.title}</Text>
                      <View style={[
                        styles.statusBadge, 
                        c.status === 'approved' && styles.statusApproved,
                        c.status === 'rejected' && styles.statusRejected,
                        c.status === 'pending' && styles.statusPending
                      ]}>
                        <Text style={styles.statusBadgeText}>{c.status}</Text>
                      </View>
                    </View>
                    <View style={styles.cardContent}>
                      <View style={styles.infoRow}>
                        <Ionicons name="person" size={16} color="#0f766e" />
                        <Text style={styles.infoText}>Creator: {c.creatorName}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Ionicons name="cash" size={16} color="#10b981" />
                        <Text style={styles.infoText}>Goal: ${c.goal} | Raised: ${c.raised}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Ionicons name="pricetag" size={16} color="#8b5cf6" />
                        <Text style={styles.infoText}>Category: {c.category}</Text>
                      </View>
                      {c.rejectionReason && (
                        <View style={styles.rejectionBox}>
                          <Text style={styles.rejectionText}>Rejection: {c.rejectionReason}</Text>
                        </View>
                      )}
                    </View>
                    {c.status === 'pending' && (
                      <View style={styles.cardActions}>
                        <TouchableOpacity 
                          onPress={() => handleApprove(c._id)}
                          activeOpacity={0.8}
                        >
                          <LinearGradient
                            colors={['#10b981', '#059669']}
                            style={styles.actionBtn}
                          >
                            <Ionicons name="checkmark-circle" size={18} color="#fff" />
                            <Text style={styles.actionBtnText}>Approve</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          onPress={() => handleReject(c._id)}
                          activeOpacity={0.8}
                        >
                          <LinearGradient
                            colors={['#ef4444', '#dc2626']}
                            style={styles.actionBtn}
                          >
                            <Ionicons name="close-circle" size={18} color="#fff" />
                            <Text style={styles.actionBtnText}>Reject</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => promptDelete(c._id)}
                          activeOpacity={0.8}
                        >
                          <LinearGradient
                            colors={['#6b7280', '#4b5563']}
                            style={styles.actionBtn}
                          >
                            <Ionicons name="trash" size={18} color="#fff" />
                            <Text style={styles.actionBtnText}>Delete</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </View>
                    )}
                    {c.status !== 'pending' && (
                      <View style={styles.cardActions}>
                          <TouchableOpacity
                            onPress={() => promptDelete(c._id)}
                            activeOpacity={0.8}
                          >
                          <LinearGradient
                            colors={['#6b7280', '#4b5563']}
                            style={styles.actionBtn}
                          >
                            <Ionicons name="trash" size={18} color="#fff" />
                            <Text style={styles.actionBtnText}>Delete</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </View>
                    )}
                  </LinearGradient>
                ))}
              </View>
            ) : tab === 'pending-campaigns' ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Pending Campaigns</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{campaigns.length}</Text>
                  </View>
                </View>
                {campaigns.map(c => (
                  <LinearGradient
                    key={c._id}
                    colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.85)']}
                    style={styles.card}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardTitle}>{c.title}</Text>
                      <View style={[styles.statusBadge, styles.statusPending]}>
                        <Text style={styles.statusBadgeText}>{c.status}</Text>
                      </View>
                    </View>
                    <View style={styles.cardContent}>
                      <View style={styles.infoRow}>
                        <Ionicons name="person" size={16} color="#0f766e" />
                        <Text style={styles.infoText}>Creator: {c.creatorName}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Ionicons name="cash" size={16} color="#10b981" />
                        <Text style={styles.infoText}>Goal: ${c.goal} | Raised: ${c.raised}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Ionicons name="pricetag" size={16} color="#8b5cf6" />
                        <Text style={styles.infoText}>Category: {c.category}</Text>
                      </View>
                    </View>
                    <View style={styles.cardActions}>
                      <TouchableOpacity 
                        onPress={() => handleApprove(c._id)}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={['#10b981', '#059669']}
                          style={styles.actionBtn}
                        >
                          <Ionicons name="checkmark-circle" size={18} color="#fff" />
                          <Text style={styles.actionBtnText}>Approve</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        onPress={() => handleReject(c._id)}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={['#ef4444', '#dc2626']}
                          style={styles.actionBtn}
                        >
                          <Ionicons name="close-circle" size={18} color="#fff" />
                          <Text style={styles.actionBtnText}>Reject</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => promptDelete(c._id)}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={['#6b7280', '#4b5563']}
                          style={styles.actionBtn}
                        >
                          <Ionicons name="trash" size={18} color="#fff" />
                          <Text style={styles.actionBtnText}>Delete</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </LinearGradient>
                ))}
              </View>
            ) : (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>All Users</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{users.length}</Text>
                  </View>
                </View>
                {users.map(u => (
                  <LinearGradient
                    key={u._id || u.id}
                    colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.85)']}
                    style={styles.card}
                  >
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardTitle}>{u.name || u.username}</Text>
                      <View style={[
                        styles.statusBadge,
                        (u.status || 'active') === 'active' ? styles.statusApproved : styles.statusRejected
                      ]}>
                        <Text style={styles.statusBadgeText}>{u.status || 'active'}</Text>
                      </View>
                    </View>
                    <View style={styles.cardContent}>
                      <View style={styles.infoRow}>
                        <Ionicons name="mail" size={16} color="#2563eb" />
                        <Text style={styles.infoText}>Email: {u.email}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Ionicons name="shield" size={16} color="#8b5cf6" />
                        <Text style={styles.infoText}>Role: {u.role}</Text>
                      </View>
                    </View>
                    <View style={styles.cardActions}>
                      <TouchableOpacity 
                        onPress={() => handleUserStatus(u._id, u.status || 'active')}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={u.status === 'active' ? ['#ef4444', '#dc2626'] : ['#10b981', '#059669']}
                          style={styles.actionBtn}
                        >
                          <Ionicons 
                            name={u.status === 'active' ? 'ban' : 'checkmark-circle'} 
                            size={18} 
                            color="#fff" 
                          />
                          <Text style={styles.actionBtnText}>
                            {u.status === 'active' ? 'Restrict' : 'Unrestrict'}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                      {u.role !== 'admin' && (
                        <TouchableOpacity 
                          onPress={() => handlePromoteToAdmin(u._id, u.name || u.username)}
                          activeOpacity={0.8}
                        >
                          <LinearGradient
                            colors={['#8b5cf6', '#7c3aed']}
                            style={styles.actionBtn}
                          >
                            <Ionicons name="arrow-up-circle" size={18} color="#fff" />
                            <Text style={styles.actionBtnText}>Promote</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      )}
                    </View>
                  </LinearGradient>
                ))}
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </LinearGradient>

      {/* Reject Modal */}
      <Modal
        visible={showRejectModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRejectModal(false)}
      >
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={['rgba(255,255,255,0.98)', 'rgba(255,255,255,0.95)']}
            style={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <Ionicons name="warning" size={32} color="#ef4444" />
              <Text style={styles.modalTitle}>Rejection Reason</Text>
            </View>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Enter reason for rejection..."
              style={styles.modalInput}
              multiline
              numberOfLines={4}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity 
                onPress={() => setShowRejectModal(false)}
                activeOpacity={0.8}
              >
                <View style={styles.modalCancelBtn}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={submitReject}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#ef4444', '#dc2626']}
                  style={styles.modalSubmitBtn}
                >
                  <Text style={styles.modalSubmitText}>Submit</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </Modal>

      {/* Promote Modal */}
      <Modal
        visible={showPromoteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPromoteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={['rgba(255,255,255,0.98)', 'rgba(255,255,255,0.95)']}
            style={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <Ionicons name="shield-checkmark" size={32} color="#8b5cf6" />
              <Text style={styles.modalTitle}>Promote to Admin</Text>
            </View>
            <Text style={styles.modalDescription}>
              Are you sure you want to promote <Text style={styles.modalUserName}>{promoteUserName}</Text> to admin?
            </Text>
            <Text style={styles.modalWarning}>
              This action will give them full administrative privileges.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity 
                onPress={() => setShowPromoteModal(false)}
                activeOpacity={0.8}
              >
                <View style={styles.modalCancelBtn}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={confirmPromoteToAdmin}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#8b5cf6', '#7c3aed']}
                  style={styles.modalSubmitBtn}
                >
                  <Text style={styles.modalSubmitText}>Promote</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => { setShowDeleteModal(false); setDeleteCampaignId(null); }}
      >
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={['rgba(255,255,255,0.98)', 'rgba(255,255,255,0.95)']}
            style={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <Ionicons name="trash" size={32} color="#6b7280" />
              <Text style={styles.modalTitle}>Confirm Delete</Text>
            </View>
            <Text style={styles.modalDescription}>
              Are you sure you want to permanently delete this campaign? This action cannot be undone.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity 
                onPress={() => { setShowDeleteModal(false); setDeleteCampaignId(null); }}
                activeOpacity={0.8}
              >
                <View style={styles.modalCancelBtn}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => handleDelete(deleteCampaignId)}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#ef4444', '#dc2626']}
                  style={styles.modalSubmitBtn}
                >
                  <Text style={styles.modalSubmitText}>Delete</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  blobContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.15,
  },
  blob1: {
    width: 300,
    height: 300,
    backgroundColor: '#8b5cf6',
    top: -100,
    left: -100,
  },
  blob2: {
    width: 400,
    height: 400,
    backgroundColor: '#ec4899',
    top: 200,
    right: -150,
  },
  blob3: {
    width: 350,
    height: 350,
    backgroundColor: '#10b981',
    bottom: -100,
    left: 50,
  },
  container: {
    padding: 20,
    paddingBottom: 40,
  },
  headerContainer: {
    marginBottom: 24,
  },
  headerCard: {
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  heading: {
    fontSize: 32,
    fontWeight: '800',
    color: '#fff',
    marginTop: 12,
    letterSpacing: 0.5,
  },
  subheading: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
  },
  tabBarContainer: {
    marginBottom: 24,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    position: 'relative',
  },
  activeTab: {
    overflow: 'hidden',
  },
  activeTabGradient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
  },
  tabIcon: {
    marginRight: 6,
    zIndex: 1,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
    zIndex: 1,
  },
  section: {
    width: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  badgeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  card: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f766e',
    flex: 1,
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusApproved: {
    backgroundColor: '#d1fae5',
  },
  statusRejected: {
    backgroundColor: '#fee2e2',
  },
  statusPending: {
    backgroundColor: '#fef3c7',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
    color: '#1f2937',
  },
  cardContent: {
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#374151',
    marginLeft: 8,
    flex: 1,
  },
  rejectionBox: {
    backgroundColor: '#fee2e2',
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  rejectionText: {
    fontSize: 13,
    color: '#991b1b',
    fontStyle: 'italic',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    marginLeft: 6,
  },
  loadingContainer: {
    alignItems: 'center',
    marginTop: 60,
  },
  loadingText: {
    fontSize: 16,
    color: '#fff',
    marginTop: 16,
    fontWeight: '600',
  },
  accessDeniedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  accessDeniedCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 24,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  accessDeniedTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ef4444',
    marginTop: 20,
    marginBottom: 12,
  },
  accessDeniedText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    padding: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 12,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1f2937',
    marginTop: 12,
  },
  modalInput: {
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 16,
    padding: 16,
    fontSize: 15,
    color: '#374151',
    backgroundColor: '#f9fafb',
    marginBottom: 20,
    textAlignVertical: 'top',
    minHeight: 100,
  },
  modalDescription: {
    fontSize: 16,
    color: '#374151',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 24,
  },
  modalUserName: {
    fontWeight: '700',
    color: '#8b5cf6',
  },
  modalWarning: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6b7280',
  },
  modalSubmitBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  modalSubmitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});