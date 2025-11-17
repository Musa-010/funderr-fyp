// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract Funding {
    struct Campaign {
        address creator;
        string title;
        string description;
        uint256 targetAmount;
        uint256 raisedAmount;
        uint256 deadline;
        bool completed;
    }

    mapping(uint256 => Campaign) public campaigns;
    mapping(uint256 => mapping(address => uint256)) public contributions;
    uint256 public campaignCount = 0;

    event CampaignCreated(uint256 indexed campaignId, address indexed creator, uint256 targetAmount);
    event ContributionMade(uint256 indexed campaignId, address indexed contributor, uint256 amount);
    event CampaignCompleted(uint256 indexed campaignId, uint256 totalRaised);

    // Create a new campaign
    function createCampaign(
        string memory _title,
        string memory _description,
        uint256 _targetAmount,
        uint256 _durationDays
    ) public {
        require(_targetAmount > 0, "Target amount must be greater than 0");
        
        campaigns[campaignCount] = Campaign({
            creator: msg.sender,
            title: _title,
            description: _description,
            targetAmount: _targetAmount,
            raisedAmount: 0,
            deadline: block.timestamp + (_durationDays * 1 days),
            completed: false
        });

        emit CampaignCreated(campaignCount, msg.sender, _targetAmount);
        campaignCount++;
    }

    // Contribute to a campaign
    function contribute(uint256 _campaignId) public payable {
        require(_campaignId < campaignCount, "Campaign does not exist");
        require(msg.value > 0, "Contribution must be greater than 0");
        
        Campaign storage campaign = campaigns[_campaignId];
        require(block.timestamp < campaign.deadline, "Campaign has ended");
        require(!campaign.completed, "Campaign is already completed");

        contributions[_campaignId][msg.sender] += msg.value;
        campaign.raisedAmount += msg.value;

        emit ContributionMade(_campaignId, msg.sender, msg.value);

        // Check if target is reached
        if (campaign.raisedAmount >= campaign.targetAmount) {
            campaign.completed = true;
            emit CampaignCompleted(_campaignId, campaign.raisedAmount);
        }
    }

    // Get campaign details
    function getCampaign(uint256 _campaignId) public view returns (Campaign memory) {
        require(_campaignId < campaignCount, "Campaign does not exist");
        return campaigns[_campaignId];
    }

    // Withdraw funds (only campaign creator)
    function withdrawFunds(uint256 _campaignId) public {
        require(_campaignId < campaignCount, "Campaign does not exist");
        Campaign storage campaign = campaigns[_campaignId];
        require(msg.sender == campaign.creator, "Only creator can withdraw");
        require(campaign.completed || block.timestamp > campaign.deadline, "Campaign still ongoing");

        uint256 amount = campaign.raisedAmount;
        campaign.raisedAmount = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdrawal failed");
    }

    // Get total campaigns
    function getCampaignCount() public view returns (uint256) {
        return campaignCount;
    }
}
