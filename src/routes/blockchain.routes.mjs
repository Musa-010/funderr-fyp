import express from 'express';
import {
  createCampaignOnChain,
  getCampaignFromChain,
  contributeToCampaign,
  getCampaignCount,
  withdrawFunds
} from '../services/blockchain.mjs';

const router = express.Router();

// Create a campaign on blockchain
router.post('/create-campaign', async (req, res) => {
  try {
    const { title, description, targetAmount, durationDays } = req.body;

    if (!title || !description || !targetAmount || !durationDays) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const result = await createCampaignOnChain(title, description, targetAmount, durationDays);
    res.json(result);
  } catch (error) {
    console.error('Create campaign error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get campaign details from blockchain
router.get('/campaign/:id', async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    if (isNaN(campaignId)) {
      return res.status(400).json({ error: "Invalid campaign ID" });
    }

    const campaign = await getCampaignFromChain(campaignId);
    res.json(campaign);
  } catch (error) {
    console.error('Get campaign error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Contribute to a campaign
router.post('/contribute', async (req, res) => {
  try {
    const { campaignId, amountETH } = req.body;

    if (campaignId === undefined || !amountETH) {
      return res.status(400).json({ error: "Missing campaignId or amountETH" });
    }

    const result = await contributeToCampaign(campaignId, amountETH);
    res.json(result);
  } catch (error) {
    console.error('Contribute error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get total campaign count
router.get('/campaign-count', async (req, res) => {
  try {
    const count = await getCampaignCount();
    res.json({ count });
  } catch (error) {
    console.error('Get campaign count error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Withdraw funds from campaign
router.post('/withdraw/:id', async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);

    if (isNaN(campaignId)) {
      return res.status(400).json({ error: "Invalid campaign ID" });
    }

    const result = await withdrawFunds(campaignId);
    res.json(result);
  } catch (error) {
    console.error('Withdraw error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
