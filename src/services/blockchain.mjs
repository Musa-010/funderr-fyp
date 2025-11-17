import { ethers } from "ethers";
import dotenv from "dotenv";

dotenv.config();

let provider;
let wallet;
let contract;
let contractReady = false;

try {
  if (process.env.SEPOLIA_RPC_URL && process.env.PRIVATE_KEY && process.env.FUNDING_CONTRACT_ADDRESS) {
    provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
    wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    
    const CONTRACT_ABI = [
      "function createCampaign(string memory _title, string memory _description, uint256 _targetAmount, uint256 _durationDays) public",
      "function contribute(uint256 _campaignId) public payable",
      "function getCampaign(uint256 _campaignId) public view returns (tuple(address creator, string title, string description, uint256 targetAmount, uint256 raisedAmount, uint256 deadline, bool completed))",
      "function getCampaignCount() public view returns (uint256)",
      "function withdrawFunds(uint256 _campaignId) public",
      "event CampaignCreated(uint256 indexed campaignId, address indexed creator, uint256 targetAmount)",
      "event ContributionMade(uint256 indexed campaignId, address indexed contributor, uint256 amount)"
    ];
    
    contract = new ethers.Contract(process.env.FUNDING_CONTRACT_ADDRESS, CONTRACT_ABI, wallet);
    contractReady = true;
    console.log("✅ Blockchain service initialized successfully");
  } else {
    console.warn("⚠️  Blockchain service disabled: Missing SEPOLIA_RPC_URL, PRIVATE_KEY, or FUNDING_CONTRACT_ADDRESS in .env");
    console.warn("   Blockchain endpoints will return an error until these are configured");
  }
} catch (error) {
  console.error("❌ Failed to initialize blockchain service:", error.message);
}

const checkBlockchainReady = () => {
  if (!contractReady) {
    throw new Error("Blockchain service not configured. Please add SEPOLIA_RPC_URL, PRIVATE_KEY, and FUNDING_CONTRACT_ADDRESS to .env file");
  }
};

export const createCampaignOnChain = async (title, description, targetAmount, durationDays) => {
  try {
    checkBlockchainReady();
    console.log("Creating campaign on blockchain...");
    console.log("Title:", title);
    console.log("Target Amount (ETH):", targetAmount);
    
    const tx = await contract.createCampaign(
      title,
      description,
      ethers.parseEther(targetAmount.toString()),
      durationDays
    );
    
    const receipt = await tx.wait();
    console.log("Campaign created! Transaction hash:", receipt.hash);
    
    return { 
      success: true, 
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber
    };
  } catch (error) {
    console.error("Blockchain error:", error.message);
    throw error;
  }
};

export const getCampaignFromChain = async (campaignId) => {
  try {
    checkBlockchainReady();
    console.log("Fetching campaign", campaignId, "from blockchain...");
    const campaign = await contract.getCampaign(campaignId);
    
    return {
      creator: campaign.creator,
      title: campaign.title,
      description: campaign.description,
      targetAmount: ethers.formatEther(campaign.targetAmount),
      raisedAmount: ethers.formatEther(campaign.raisedAmount),
      deadline: new Date(Number(campaign.deadline) * 1000).toISOString(),
      completed: campaign.completed
    };
  } catch (error) {
    console.error("Blockchain error:", error.message);
    throw error;
  }
};

export const contributeToCampaign = async (campaignId, amountETH) => {
  try {
    checkBlockchainReady();
    console.log("Contributing to campaign", campaignId, "amount:", amountETH, "ETH");
    
    const tx = await contract.contribute(campaignId, {
      value: ethers.parseEther(amountETH.toString())
    });
    
    const receipt = await tx.wait();
    console.log("Contribution successful! Transaction hash:", receipt.hash);
    
    return {
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber
    };
  } catch (error) {
    console.error("Blockchain error:", error.message);
    throw error;
  }
};

export const getCampaignCount = async () => {
  try {
    checkBlockchainReady();
    const count = await contract.getCampaignCount();
    return Number(count);
  } catch (error) {
    console.error("Blockchain error:", error.message);
    throw error;
  }
};

export const withdrawFunds = async (campaignId) => {
  try {
    checkBlockchainReady();
    console.log("Withdrawing funds from campaign", campaignId);
    
    const tx = await contract.withdrawFunds(campaignId);
    const receipt = await tx.wait();
    
    console.log("Withdrawal successful! Transaction hash:", receipt.hash);
    
    return {
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber
    };
  } catch (error) {
    console.error("Blockchain error:", error.message);
    throw error;
  }
};
