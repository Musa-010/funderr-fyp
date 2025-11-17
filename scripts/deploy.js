async function main() {
  console.log("Deploying Funding contract...");

  const Funding = await ethers.getContractFactory("Funding");
  const funding = await Funding.deploy();
  await funding.waitForDeployment();

  const contractAddress = await funding.getAddress();
  console.log("Funding contract deployed to:", contractAddress);
  console.log("\nSave this address in your .env file as FUNDING_CONTRACT_ADDRESS");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
