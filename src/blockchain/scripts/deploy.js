const hre = require("hardhat");

async function main() {
  const Funderr = await hre.ethers.deployContract("Funderr");
  await Funderr.waitForDeployment();

  console.log("Funderr deployed to:", await Funderr.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
