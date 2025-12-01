import express from 'express';
import Campaign from '../models/Campaign.mjs';
import User from '../models/User.mjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import NotificationService from '../services/NotificationService.mjs';

dotenv.config();
const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'funderr-secret-key';

// Middleware to authenticate user
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authorization token required' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

// Middleware to check admin role
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

// Create a new campaign
router.post('/', authenticate, async (req, res) => {
  try {
    // Check if user is restricted
    if (req.user.status === 'restricted') {
      return res.status(403).json({ 
        message: 'Your account is restricted. You cannot create campaigns at this time. Please contact the administrator for assistance.',
        code: 'USER_RESTRICTED'
      });
    }
    
    // Check if campaign creator is approved
    if (req.user.role === 'campaign_creator' && req.user.approvalStatus !== 'approved') {
      if (req.user.approvalStatus === 'pending') {
        return res.status(403).json({ 
          message: 'Your profile is awaiting admin approval. You cannot create campaigns until approved.',
          code: 'APPROVAL_PENDING'
        });
      } else if (req.user.approvalStatus === 'rejected') {
        return res.status(403).json({ 
          message: `Your profile was rejected: ${req.user.rejectionReason || 'No reason provided'}. Please contact support.`,
          code: 'APPROVAL_REJECTED'
        });
      }
    }
    
    const { title, description, goal, category, imageKey } = req.body;
    const campaign = new Campaign({
      title,
      description,
      goal,
      category,
      imageKey,
      creatorId: req.user._id,
      creatorName: req.user.name,
      status: 'pending',
    });
    await campaign.save();
    
    // Notify admins about new campaign pending approval
    try {
      await NotificationService.notifyNewCampaignPending(campaign, req.user.name);
    } catch (notifError) {
      console.error('Failed to send new campaign notification:', notifError);
    }
    
    res.status(201).json(campaign);
  } catch (error) {
    res.status(500).json({ message: 'Error creating campaign', error });
  }
});

// Get featured campaigns (public - no auth required)
router.get('/featured', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 6;
    const campaigns = await Campaign.find({ status: 'approved' })
      .sort({ dateCreated: -1 })
      .limit(limit)
      .select('title description goal amountRaised contributors category imageKey creatorName dateCreated duration');
    
    // Add computed fields
    const campaignsWithStats = campaigns.map(campaign => ({
      ...campaign.toObject(),
      contributorsCount: campaign.contributors ? campaign.contributors.length : 0
    }));
    
    res.status(200).json(campaignsWithStats);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching featured campaigns', error });
  }
});

// List campaigns (optionally filter by status)
router.get('/', authenticate, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const campaigns = await Campaign.find(filter).sort({ dateCreated: -1 });
    res.status(200).json(campaigns);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching campaigns', error });
  }
});

// Approve a campaign (admin only)
router.put('/:id/approve', authenticate, requireAdmin, async (req, res) => {
  try {
    const campaign = await Campaign.findByIdAndUpdate(
      req.params.id,
      { status: 'approved', rejectionReason: '' },
      { new: true }
    );
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    
    // Notify the campaign creator
    try {
      await NotificationService.notifyCampaignApproved(campaign);
    } catch (notifError) {
      console.error('Failed to send campaign approval notification:', notifError);
    }
    
    // Notify all donors about new campaign
    try {
      await NotificationService.notifyNewCampaign(campaign);
    } catch (notifError) {
      console.error('Failed to send new campaign notification to donors:', notifError);
    }
    
    res.status(200).json(campaign);
  } catch (error) {
    res.status(500).json({ message: 'Error approving campaign', error });
  }
});

// Reject a campaign (admin only)
router.put('/:id/reject', authenticate, requireAdmin, async (req, res) => {
  try {
    const { reason } = req.body;
    const campaign = await Campaign.findByIdAndUpdate(
      req.params.id,
      { status: 'rejected', rejectionReason: reason || 'Not approved by admin' },
      { new: true }
    );
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    
    // Notify the campaign creator about rejection
    try {
      await NotificationService.notifyCampaignRejected(campaign, reason || 'Not approved by admin');
    } catch (notifError) {
      console.error('Failed to send campaign rejection notification:', notifError);
    }
    
    res.status(200).json(campaign);
  } catch (error) {
    res.status(500).json({ message: 'Error rejecting campaign', error });
  }
});

// Get campaigns for a specific user
router.get('/user/:userId', authenticate, async (req, res) => {
  try {
    const campaigns = await Campaign.find({ creatorId: req.params.userId });
    res.status(200).json(campaigns);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user campaigns', error });
  }
});

// Delete a campaign (admin only)
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const campaign = await Campaign.findByIdAndDelete(req.params.id);
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    res.status(200).json({ message: 'Campaign deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting campaign', error });
  }
});

// ===================== ACCOUNTABILITY / SPENDINGS ROUTES =====================

// Get a single campaign by ID (public - for viewing spendings)
router.get('/:id', async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    res.status(200).json(campaign);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching campaign', error });
  }
});

// Get spendings for a campaign (public - donors can view)
router.get('/:id/spendings', async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    
    const totalSpent = (campaign.spendings || []).reduce((sum, s) => sum + s.amount, 0);
    
    res.status(200).json({
      spendings: campaign.spendings || [],
      totalSpent,
      amountRaised: campaign.amountRaised || 0,
      remainingFunds: (campaign.amountRaised || 0) - totalSpent
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching spendings', error });
  }
});

// Add a spending record (campaign creator only)
router.post('/:id/spendings', authenticate, async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    
    // Verify the user is the campaign creator
    if (campaign.creatorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the campaign creator can add spending records' });
    }
    
    const { description, amount, receiptUrl, receiptPublicId, category, blockchainRaised } = req.body;
    
    // Validate required fields
    if (!description || !amount || !receiptUrl) {
      return res.status(400).json({ message: 'Description, amount, and receipt are required' });
    }
    
    // Validate amount is positive
    if (amount <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than 0' });
    }
    
    // Calculate total spent so far
    const currentTotalSpent = (campaign.spendings || []).reduce((sum, s) => sum + s.amount, 0);
    
    // Use blockchain raised amount if provided (more accurate), otherwise fall back to MongoDB
    // This handles the case where donations are made via blockchain but MongoDB isn't synced
    const effectiveRaised = blockchainRaised !== undefined && blockchainRaised !== null 
      ? parseFloat(blockchainRaised) 
      : (campaign.amountRaised || 0);
    
    // Check if spending exceeds available funds
    if (currentTotalSpent + amount > effectiveRaised) {
      return res.status(400).json({ 
        message: 'Spending amount exceeds available funds',
        availableFunds: effectiveRaised - currentTotalSpent,
        totalRaised: effectiveRaised,
        totalSpent: currentTotalSpent
      });
    }
    
    // Add the spending record
    const spending = {
      description,
      amount,
      receiptUrl,
      receiptPublicId,
      category: category || 'General',
      date: new Date()
    };
    
    campaign.spendings = campaign.spendings || [];
    campaign.spendings.push(spending);
    await campaign.save();
    
    res.status(201).json({
      message: 'Spending record added successfully',
      spending: campaign.spendings[campaign.spendings.length - 1],
      totalSpent: currentTotalSpent + amount,
      remainingFunds: campaign.amountRaised - (currentTotalSpent + amount)
    });
  } catch (error) {
    res.status(500).json({ message: 'Error adding spending record', error });
  }
});

// Delete a spending record (campaign creator only)
router.delete('/:id/spendings/:spendingId', authenticate, async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ message: 'Campaign not found' });
    
    // Verify the user is the campaign creator
    if (campaign.creatorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the campaign creator can delete spending records' });
    }
    
    // Find and remove the spending
    const spendingIndex = campaign.spendings.findIndex(
      s => s._id.toString() === req.params.spendingId
    );
    
    if (spendingIndex === -1) {
      return res.status(404).json({ message: 'Spending record not found' });
    }
    
    campaign.spendings.splice(spendingIndex, 1);
    await campaign.save();
    
    res.status(200).json({ message: 'Spending record deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting spending record', error });
  }
});

export default router;
