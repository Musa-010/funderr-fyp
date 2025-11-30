/**
 * Mobile Campaign Details Screen - Redesigned
 * Matches the provided design with dynamic data from MongoDB
 * Includes MetaMask wallet integration for donations
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  StatusBar,
  Alert,
  ActivityIndicator,
  Share,
  Dimensions,
  RefreshControl,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiService } from '../services/ApiService';
import { useWallet } from '../context/WalletContext';

const { width } = Dimensions.get('window');
const imageWidth = (width - 48 - 12) / 2; // Two images with padding and gap

const CampaignDetailsScreen = ({ route, navigation }) => {
  const { campaign: initialCampaign, campaignId, id } = route.params || {};
  
  // Support both 'id' and 'campaignId' parameters
  const passedId = campaignId || id;
  
  // Wallet context
  const {
    isConnected: walletConnected,
    walletAddress,
    balance: walletBalance,
    connect: connectWallet,
    sendTransaction,
    isConnecting: walletConnecting,
  } = useWallet();
  
  // State
  const [campaign, setCampaign] = useState(initialCampaign || null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDonating, setIsDonating] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [error, setError] = useState(null);
  
  // Donation modal state
  const [showDonationModal, setShowDonationModal] = useState(false);
  const [donationAmount, setDonationAmount] = useState('');
  const [donationStep, setDonationStep] = useState('amount'); // 'amount', 'confirm', 'processing', 'success'

  // Fetch campaign data from API
  const fetchCampaign = useCallback(async (showRefresh = false) => {
    const targetId = passedId || initialCampaign?._id;
    
    if (!targetId) {
      setError('No campaign ID provided');
      setIsLoading(false);
      return;
    }

    try {
      if (showRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      console.log('Fetching campaign with ID:', targetId);
      const data = await ApiService.getCampaignById(targetId);
      console.log('Campaign data received:', data);
      
      if (data) {
        setCampaign(data);
      } else {
        setError('Campaign not found');
      }
    } catch (err) {
      console.error('Error fetching campaign:', err);
      setError(err.message || 'Failed to load campaign details');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [passedId, initialCampaign]);

  useEffect(() => {
    // If we have initialCampaign with full data, use it directly
    if (initialCampaign && initialCampaign._id && initialCampaign.title) {
      setCampaign(initialCampaign);
      setIsLoading(false);
    } else {
      // Otherwise fetch from API using the ID
      fetchCampaign();
    }
  }, []);

  // Handle refresh
  const onRefresh = useCallback(async () => {
    const targetId = passedId || campaign?._id || initialCampaign?._id;
    if (!targetId) return;
    
    try {
      setIsRefreshing(true);
      const data = await ApiService.getCampaignById(targetId);
      if (data) {
        setCampaign(data);
      }
    } catch (err) {
      console.error('Error refreshing campaign:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [passedId, campaign, initialCampaign]);

  // Handle share
  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this campaign: ${campaign?.title}\n\nHelp support this cause on Funderr!`,
        title: campaign?.title,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  // Handle donate
  const handleDonate = async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      
      if (!token) {
        Alert.alert(
          'Sign In Required',
          'Please sign in to make a donation',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign In', onPress: () => navigation.navigate('SignIn') }
          ]
        );
        return;
      }

      if (!walletConnected) {
        Alert.alert(
          'Connect Wallet',
          'Please connect your MetaMask wallet to make donations',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Connect Wallet', 
              onPress: async () => {
                await connectWallet();
              }
            }
          ]
        );
        return;
      }

      // Show donation modal
      setShowDonationModal(true);
      setDonationStep('amount');
      setDonationAmount('');
    } catch (error) {
      console.error('Donation error:', error);
      Alert.alert('Error', 'Failed to process donation');
    }
  };

  // Process donation
  const processDonation = async () => {
    const amount = parseFloat(donationAmount);
    
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid donation amount');
      return;
    }

    if (amount > parseFloat(walletBalance || 0)) {
      Alert.alert('Insufficient Balance', `Your wallet balance (${parseFloat(walletBalance).toFixed(4)} ETH) is less than the donation amount`);
      return;
    }

    setDonationStep('confirm');
  };

  // Confirm and send donation
  const confirmDonation = async () => {
    setDonationStep('processing');
    setIsDonating(true);

    try {
      // Get campaign wallet address (in real app, this would be from campaign data)
      // For now using a placeholder - in production this should be the campaign's ETH address
      const campaignWalletAddress = campaign.walletAddress || '0x742d35Cc6634C0532925a3b844Bc9e7595f73F30';
      
      // Send transaction via MetaMask
      const result = await sendTransaction(campaignWalletAddress, donationAmount);

      if (result.success) {
        // Update backend with donation record
        try {
          await ApiService.recordDonation({
            campaignId: campaign._id,
            amount: parseFloat(donationAmount),
            transactionHash: result.transactionHash,
            walletAddress: walletAddress,
          });
        } catch (apiError) {
          console.log('Backend update failed, but transaction succeeded:', apiError);
        }

        setDonationStep('success');
        
        // Refresh campaign data
        setTimeout(() => {
          onRefresh();
        }, 2000);
      } else {
        throw new Error(result.error || 'Transaction failed');
      }
    } catch (error) {
      console.error('Donation failed:', error);
      setDonationStep('amount');
      Alert.alert('Donation Failed', error.message || 'Failed to process your donation. Please try again.');
    } finally {
      setIsDonating(false);
    }
  };

  // Close donation modal
  const closeDonationModal = () => {
    setShowDonationModal(false);
    setDonationAmount('');
    setDonationStep('amount');
  };

  // Quick amount buttons
  const quickAmounts = ['0.01', '0.05', '0.1', '0.5', '1'];

  // Calculate days remaining
  const calculateDaysRemaining = () => {
    if (!campaign?.dateCreated || !campaign?.duration) return 0;
    const startDate = new Date(campaign.dateCreated);
    const endDate = new Date(startDate.getTime() + campaign.duration * 24 * 60 * 60 * 1000);
    const now = new Date();
    const diff = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  };

  // Format currency (ETH)
  const formatAmount = (amount) => {
    if (!amount) return '0 ETH';
    return `${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ETH`;
  };

  // Loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#14b8a6" />
          <Text style={styles.loadingText}>Loading campaign...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error || !campaign) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>😕</Text>
          <Text style={styles.errorText}>{error || 'Campaign not found'}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => fetchCampaign()}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.backButtonAlt}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonAltText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const daysRemaining = calculateDaysRemaining();
  const contributorsCount = campaign.contributors?.length || 0;
  
  // Get campaign images (main + additional)
  const placeholderImage = 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=800&q=80';
  const mainImage = campaign.imageKey || placeholderImage;
  
  // Simulated additional images (in real app, these would come from the campaign data)
  const additionalImages = [
    campaign.imageKey || 'https://images.unsplash.com/photo-1509099836639-18ba1795216d?w=400&q=80',
    'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=400&q=80',
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      
      {/* Header */}
      <SafeAreaView style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.headerButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={handleShare}
        >
          <Text style={styles.headerButtonText}>Share</Text>
        </TouchableOpacity>
      </SafeAreaView>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            colors={['#14b8a6']}
            tintColor="#14b8a6"
          />
        }
      >
        {/* Image Gallery */}
        <View style={styles.imageGallery}>
          {/* Left Image with count badge */}
          <View style={styles.imageWrapper}>
            <Image
              source={{ uri: additionalImages[0] }}
              style={styles.galleryImage}
              resizeMode="cover"
            />
            <View style={styles.imageCountBadge}>
              <Text style={styles.imageCountText}>10+</Text>
              <Text style={styles.imageCountLabel}>Image</Text>
            </View>
          </View>
          
          {/* Right Image with play button */}
          <View style={styles.imageWrapper}>
            <Image
              source={{ uri: additionalImages[1] }}
              style={styles.galleryImage}
              resizeMode="cover"
            />
            <View style={styles.playButton}>
              <Text style={styles.playIcon}>▶</Text>
            </View>
          </View>
        </View>

        {/* Campaign Info */}
        <View style={styles.infoSection}>
          {/* Category */}
          <Text style={styles.category}>{campaign.category || 'General'}</Text>
          
          {/* Title and Avatar Row */}
          <View style={styles.titleRow}>
            <View style={styles.titleContainer}>
              <Text style={styles.title}>{campaign.title}</Text>
              <Text style={styles.daysLeft}>{daysRemaining} Days Left</Text>
            </View>
            
            {/* Contributors Avatars */}
            <View style={styles.avatarStack}>
              {[...Array(Math.min(3, contributorsCount || 3))].map((_, index) => (
                <View 
                  key={index} 
                  style={[
                    styles.avatar, 
                    { right: index * 12, zIndex: 3 - index }
                  ]}
                >
                  <Text style={styles.avatarText}>
                    {String.fromCharCode(65 + index)}
                  </Text>
                </View>
              ))}
              {contributorsCount > 3 && (
                <View style={[styles.avatar, styles.avatarCount, { right: 36, zIndex: 0 }]}>
                  <Text style={styles.avatarCountText}>{contributorsCount - 3}+</Text>
                </View>
              )}
            </View>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <View style={styles.statIconContainer}>
                <Text style={styles.statIcon}>◎</Text>
              </View>
              <View>
                <Text style={styles.statLabel}>Target amount</Text>
                <Text style={styles.statValue}>{formatAmount(campaign.goal)}</Text>
              </View>
            </View>
            
            <View style={styles.statItem}>
              <View style={styles.statIconContainer}>
                <Text style={styles.statIcon}>◎</Text>
              </View>
              <View>
                <Text style={styles.statLabel}>Raised</Text>
                <Text style={styles.statValue}>{formatAmount(campaign.amountRaised)}</Text>
              </View>
            </View>
          </View>

          {/* Creator */}
          <View style={styles.creatorRow}>
            <View style={styles.creatorAvatar}>
              <Text style={styles.creatorAvatarText}>
                {campaign.creatorName?.charAt(0)?.toUpperCase() || 'C'}
              </Text>
            </View>
            <Text style={styles.creatorLabel}>by </Text>
            <Text style={styles.creatorName}>{campaign.creatorName || 'Anonymous'}</Text>
          </View>

          {/* Description */}
          <View style={styles.descriptionContainer}>
            <Text style={styles.description} numberOfLines={showFullDescription ? undefined : 4}>
              {campaign.description}
            </Text>
            {campaign.description?.length > 200 && (
              <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)}>
                <Text style={styles.readMore}>
                  {showFullDescription ? 'Show Less' : 'Read More'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Spacer for button */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Fixed Donate Button */}
      <View style={styles.donateButtonContainer}>
        <TouchableOpacity
          style={[styles.donateButton, isDonating && styles.buttonDisabled]}
          onPress={handleDonate}
          disabled={isDonating}
          activeOpacity={0.8}
        >
          {isDonating ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <View style={styles.donateButtonContent}>
              {walletConnected && (
                <Text style={styles.walletIndicator}>🦊 </Text>
              )}
              <Text style={styles.donateButtonText}>
                {walletConnected ? 'Donate with ETH' : 'Connect Wallet to Donate'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Donation Modal */}
      <Modal
        visible={showDonationModal}
        animationType="slide"
        transparent={true}
        onRequestClose={closeDonationModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {donationStep === 'success' ? '🎉 Thank You!' : 'Make a Donation'}
              </Text>
              {donationStep !== 'processing' && (
                <TouchableOpacity onPress={closeDonationModal}>
                  <Text style={styles.modalCloseButton}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Amount Step */}
            {donationStep === 'amount' && (
              <View style={styles.modalBody}>
                <Text style={styles.campaignTitle}>{campaign?.title}</Text>
                
                {/* Wallet Info */}
                <View style={styles.walletInfoBox}>
                  <Text style={styles.walletLabel}>Your Wallet Balance</Text>
                  <Text style={styles.walletBalanceText}>
                    Ξ {parseFloat(walletBalance || 0).toFixed(4)} ETH
                  </Text>
                </View>

                {/* Amount Input */}
                <Text style={styles.inputLabel}>Enter Amount (ETH)</Text>
                <View style={styles.amountInputContainer}>
                  <Text style={styles.currencyPrefix}>Ξ</Text>
                  <TextInput
                    style={styles.amountInput}
                    value={donationAmount}
                    onChangeText={setDonationAmount}
                    placeholder="0.00"
                    placeholderTextColor="#9ca3af"
                    keyboardType="decimal-pad"
                  />
                </View>

                {/* Quick Amount Buttons */}
                <View style={styles.quickAmounts}>
                  {quickAmounts.map((amount) => (
                    <TouchableOpacity
                      key={amount}
                      style={[
                        styles.quickAmountButton,
                        donationAmount === amount && styles.quickAmountButtonActive
                      ]}
                      onPress={() => setDonationAmount(amount)}
                    >
                      <Text style={[
                        styles.quickAmountText,
                        donationAmount === amount && styles.quickAmountTextActive
                      ]}>
                        {amount} ETH
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Continue Button */}
                <TouchableOpacity
                  style={[
                    styles.continueButton,
                    (!donationAmount || parseFloat(donationAmount) <= 0) && styles.buttonDisabled
                  ]}
                  onPress={processDonation}
                  disabled={!donationAmount || parseFloat(donationAmount) <= 0}
                >
                  <Text style={styles.continueButtonText}>Continue</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Confirm Step */}
            {donationStep === 'confirm' && (
              <View style={styles.modalBody}>
                <View style={styles.confirmBox}>
                  <Text style={styles.confirmLabel}>You're donating</Text>
                  <Text style={styles.confirmAmount}>Ξ {donationAmount} ETH</Text>
                  <Text style={styles.confirmTo}>to {campaign?.title}</Text>
                </View>

                <View style={styles.transactionDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>From</Text>
                    <Text style={styles.detailValue}>
                      {walletAddress?.substring(0, 6)}...{walletAddress?.substring(walletAddress.length - 4)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Network</Text>
                    <Text style={styles.detailValue}>Ethereum</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Gas Fee</Text>
                    <Text style={styles.detailValue}>~0.002 ETH</Text>
                  </View>
                </View>

                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setDonationStep('amount')}
                  >
                    <Text style={styles.cancelButtonText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.confirmButton}
                    onPress={confirmDonation}
                  >
                    <Text style={styles.confirmButtonText}>Confirm & Pay</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Processing Step */}
            {donationStep === 'processing' && (
              <View style={styles.modalBody}>
                <View style={styles.processingContainer}>
                  <ActivityIndicator size="large" color="#14b8a6" />
                  <Text style={styles.processingTitle}>Processing Transaction</Text>
                  <Text style={styles.processingText}>
                    Please confirm the transaction in your MetaMask wallet...
                  </Text>
                </View>
              </View>
            )}

            {/* Success Step */}
            {donationStep === 'success' && (
              <View style={styles.modalBody}>
                <View style={styles.successContainer}>
                  <View style={styles.successIcon}>
                    <Text style={styles.successIconText}>✓</Text>
                  </View>
                  <Text style={styles.successTitle}>Donation Successful!</Text>
                  <Text style={styles.successAmount}>Ξ {donationAmount} ETH</Text>
                  <Text style={styles.successMessage}>
                    Your donation to {campaign?.title} has been processed successfully. 
                    Thank you for your generosity!
                  </Text>
                  <TouchableOpacity
                    style={styles.doneButton}
                    onPress={closeDonationModal}
                  >
                    <Text style={styles.doneButtonText}>Done</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 18,
    color: '#6b7280',
    marginBottom: 20,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#14b8a6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    marginBottom: 12,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  backButtonAlt: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backButtonAltText: {
    color: '#6b7280',
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
  },
  headerButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  headerButtonText: {
    fontSize: 16,
    color: '#1f2937',
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  imageGallery: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 12,
  },
  imageWrapper: {
    flex: 1,
    height: 180,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  imageCountBadge: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -30 }, { translateY: -25 }],
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  imageCountText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  imageCountLabel: {
    color: '#ffffff',
    fontSize: 12,
  },
  playButton: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -25 }, { translateY: -25 }],
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  playIcon: {
    fontSize: 18,
    color: '#1f2937',
    marginLeft: 4,
  },
  infoSection: {
    padding: 20,
  },
  category: {
    fontSize: 16,
    fontWeight: '600',
    color: '#14b8a6',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  titleContainer: {
    flex: 1,
    marginRight: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#1f2937',
    lineHeight: 34,
    marginBottom: 6,
  },
  daysLeft: {
    fontSize: 14,
    color: '#9ca3af',
  },
  avatarStack: {
    flexDirection: 'row',
    position: 'relative',
    width: 80,
    height: 40,
  },
  avatar: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#14b8a6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  avatarCount: {
    backgroundColor: '#1f2937',
  },
  avatarCountText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 20,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f0fdfa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statIcon: {
    fontSize: 20,
    color: '#14b8a6',
  },
  statLabel: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  creatorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  creatorAvatarText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  creatorLabel: {
    fontSize: 14,
    color: '#9ca3af',
  },
  creatorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#14b8a6',
  },
  descriptionContainer: {
    marginTop: 4,
  },
  description: {
    fontSize: 15,
    color: '#6b7280',
    lineHeight: 24,
  },
  readMore: {
    fontSize: 14,
    fontWeight: '600',
    color: '#14b8a6',
    marginTop: 8,
  },
  donateButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 34,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  donateButton: {
    backgroundColor: '#14b8a6',
    borderRadius: 30,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#14b8a6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  donateButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  donateButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletIndicator: {
    fontSize: 18,
  },
  // Donation Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  modalCloseButton: {
    fontSize: 24,
    color: '#9ca3af',
    padding: 4,
  },
  modalBody: {
    padding: 20,
  },
  campaignTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 20,
    textAlign: 'center',
  },
  walletInfoBox: {
    backgroundColor: '#f0fdfa',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 24,
  },
  walletLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  walletBalanceText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#14b8a6',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    marginBottom: 16,
  },
  currencyPrefix: {
    fontSize: 24,
    fontWeight: '600',
    color: '#14b8a6',
    paddingLeft: 16,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '600',
    color: '#1f2937',
    padding: 16,
    paddingLeft: 8,
  },
  quickAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  quickAmountButton: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  quickAmountButtonActive: {
    backgroundColor: '#d1fae5',
    borderColor: '#14b8a6',
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  quickAmountTextActive: {
    color: '#14b8a6',
  },
  continueButton: {
    backgroundColor: '#14b8a6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  confirmBox: {
    backgroundColor: '#f0fdfa',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  confirmLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
  },
  confirmAmount: {
    fontSize: 36,
    fontWeight: '700',
    color: '#14b8a6',
    marginBottom: 8,
  },
  confirmTo: {
    fontSize: 14,
    color: '#6b7280',
  },
  transactionDetails: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  detailLabel: {
    fontSize: 14,
    color: '#6b7280',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  confirmButton: {
    flex: 2,
    backgroundColor: '#14b8a6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  processingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  processingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginTop: 20,
    marginBottom: 8,
  },
  processingText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 22,
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#d1fae5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  successIconText: {
    fontSize: 40,
    color: '#10b981',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
  },
  successAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#14b8a6',
    marginBottom: 16,
  },
  successMessage: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  doneButton: {
    backgroundColor: '#14b8a6',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 48,
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
});

export default CampaignDetailsScreen;
