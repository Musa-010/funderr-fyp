// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Funderr {
    struct Campaign {
        address payable creator;
        string title;
        uint256 goal;
        uint256 deadline;
        uint256 raised;
        bool withdrawn;
        bool active;
    }

    mapping(uint256 => Campaign) public campaigns;
    mapping(uint256 => mapping(address => uint256)) public donations; // campaignId => user => amount donated

    uint256 public campaignCount;

    event CampaignCreated(uint256 indexed id, address indexed creator, uint256 goal, uint256 deadline);
    event DonationReceived(uint256 indexed id, address indexed donor, uint256 amount);
    event Withdraw(uint256 indexed id, uint256 amount);
    event RefundClaimed(uint256 indexed id, address indexed donor, uint256 amount);

    // Create a new campaign
    function createCampaign(string memory _title, uint256 _goal, uint256 _durationDays) external {
        require(_goal > 0, "Goal must be > 0");
        require(_durationDays > 0, "Duration must be > 0");

        campaignCount++;

        campaigns[campaignCount] = Campaign({
            creator: payable(msg.sender),
            title: _title,
            goal: _goal,
            deadline: block.timestamp + (_durationDays * 1 days),
            raised: 0,
            withdrawn: false,
            active: true
        });

        emit CampaignCreated(campaignCount, msg.sender, _goal, block.timestamp + (_durationDays * 1 days));
    }

    // Donate ETH to a campaign
    function donate(uint256 _id) external payable {
        Campaign storage c = campaigns[_id];

        require(c.active, "Campaign not active");
        require(block.timestamp < c.deadline, "Campaign ended");
        require(msg.value > 0, "Must send ETH");

        c.raised += msg.value;
        donations[_id][msg.sender] += msg.value;

        emit DonationReceived(_id, msg.sender, msg.value);
    }

    // Creator withdraws funds (only if goal reached)
    function withdraw(uint256 _id) external {
        Campaign storage c = campaigns[_id];

        require(msg.sender == c.creator, "Not creator");
        require(c.raised >= c.goal, "Goal not reached");
        require(!c.withdrawn, "Already withdrawn");

        c.withdrawn = true;
        c.creator.transfer(c.raised);

        emit Withdraw(_id, c.raised);
    }

    // Donor can claim refund if goal not reached and campaign ended
    function refund(uint256 _id) external {
        Campaign storage c = campaigns[_id];

        require(block.timestamp >= c.deadline, "Campaign not ended");
        require(c.raised < c.goal, "Goal was reached");

        uint256 amount = donations[_id][msg.sender];
        require(amount > 0, "No donations");

        donations[_id][msg.sender] = 0;
        payable(msg.sender).transfer(amount);

        emit RefundClaimed(_id, msg.sender, amount);
    }

    function getCampaign(uint256 _id)
        external
        view
        returns (
            address creator,
            string memory title,
            uint256 goal,
            uint256 deadline,
            uint256 raised,
            bool active
        )
    {
        Campaign memory c = campaigns[_id];
        return (c.creator, c.title, c.goal, c.deadline, c.raised, c.active);
    }
}
