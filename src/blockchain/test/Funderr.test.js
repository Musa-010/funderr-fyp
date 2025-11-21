const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Funderr", function () {
  let funderr;
  let owner;
  let donor;

  beforeEach(async function () {
    [owner, donor] = await ethers.getSigners();

    const Funderr = await ethers.getContractFactory("Funderr");
    funderr = await Funderr.deploy();
    await funderr.waitForDeployment();
  });

  it("Should create a campaign", async function () {
    const title = "Test Campaign";
    const goal = ethers.parseEther("1");

    await expect(funderr.createCampaign(title, goal))
      .to.emit(funderr, "CampaignCreated");

    const campaign = await funderr.getCampaign(1);
    expect(campaign.title).to.equal(title);
    expect(campaign.goal).to.equal(goal);
    expect(campaign.creator).to.equal(owner.address);
  });

  it("Should accept donations", async function () {
    await funderr.createCampaign("Test", ethers.parseEther("1"));

    const donationAmount = ethers.parseEther("0.5");
    await funderr.connect(donor).donate(1, { value: donationAmount });

    const campaign = await funderr.getCampaign(1);
    expect(campaign.raised).to.equal(donationAmount);
  });
});