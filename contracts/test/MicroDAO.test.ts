import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { MicroDAO } from "../typechain-types";
import { executeApprovedProposals } from "../scripts/keeper";

const eth = ethers.parseEther;

describe("MicroDAO", function () {
  const VOTING_DURATION = 120; // 2 minutes

  async function deployFixture(memberCount = 3) {
    const signers = await ethers.getSigners();
    const members = signers.slice(0, memberCount);
    const outsider = signers[memberCount];
    const recipient = signers[memberCount + 1];

    const MicroDAO = await ethers.getContractFactory("MicroDAO");
    const dao = await MicroDAO.deploy(
      members.map((m) => m.address),
      VOTING_DURATION
    );
    await dao.waitForDeployment();

    return { dao, members, outsider, recipient };
  }

  async function createAndVote(
    dao: MicroDAO,
    proposer: HardhatEthersSigner,
    recipient: string,
    amount: bigint,
    description: string,
    yesVoters: HardhatEthersSigner[] = [],
    advanceToDeadline = false
  ): Promise<number> {
    const id = Number(await dao.getProposalCount());
    await dao.connect(proposer).createProposal(recipient, amount, description);
    for (const voter of yesVoters) {
      await dao.connect(voter).vote(id, true);
    }
    if (advanceToDeadline) {
      await time.increaseTo((await dao.getProposal(id)).deadline);
    }
    return id;
  }

  describe("Deployment & Membership", function () {
    it("initializes members, voting duration, and strict-majority threshold across sizes", async function () {
      for (const [count, required] of [
        [1, 1],
        [2, 2],
        [3, 2],
        [4, 3],
        [5, 3],
      ]) {
        const { dao, members, outsider } = await deployFixture(count);
        expect(await dao.getMemberCount()).to.equal(count);
        expect(await dao.getRequiredApprovals()).to.equal(required);
        expect(await dao.votingDuration()).to.equal(VOTING_DURATION);
        expect(await dao.isMember(members[0].address)).to.equal(true);
        expect(await dao.isMember(outsider.address)).to.equal(false);
        expect(await dao.getMembers()).to.deep.equal(members.map((m) => m.address));
      }
    });

    it("rejects invalid constructor arguments", async function () {
      const [m1] = await ethers.getSigners();
      const MicroDAO = await ethers.getContractFactory("MicroDAO");

      await expect(MicroDAO.deploy([], VOTING_DURATION)).to.be.revertedWithCustomError(
        MicroDAO,
        "EmptyMemberList"
      );
      await expect(MicroDAO.deploy([m1.address], 0)).to.be.revertedWithCustomError(
        MicroDAO,
        "InvalidVotingDuration"
      );
      await expect(
        MicroDAO.deploy([ethers.ZeroAddress], VOTING_DURATION)
      ).to.be.revertedWithCustomError(MicroDAO, "InvalidMemberAddress");
      await expect(
        MicroDAO.deploy([m1.address, m1.address], VOTING_DURATION)
      ).to.be.revertedWithCustomError(MicroDAO, "DuplicateMember");
    });
  });

  describe("Treasury Funding", function () {
    it("accepts ETH deposits from members via deposit() and receive(), rejecting zero or outsider transfers", async function () {
      const { dao, members, outsider } = await deployFixture(3);
      const daoAddr = await dao.getAddress();

      await expect(dao.connect(members[0]).deposit({ value: eth("1.5") }))
        .to.emit(dao, "Deposited")
        .withArgs(members[0].address, eth("1.5"), eth("1.5"));

      await expect(members[1].sendTransaction({ to: daoAddr, value: eth("0.5") }))
        .to.emit(dao, "Deposited")
        .withArgs(members[1].address, eth("0.5"), eth("2.0"));

      expect(await dao.getTreasuryBalance()).to.equal(eth("2.0"));

      await expect(dao.connect(members[0]).deposit({ value: 0 })).to.be.revertedWithCustomError(
        dao,
        "ZeroDeposit"
      );
      await expect(
        members[0].sendTransaction({ to: daoAddr, value: 0 })
      ).to.be.revertedWithCustomError(dao, "ZeroDeposit");
      await expect(
        dao.connect(outsider).deposit({ value: eth("1.0") })
      ).to.be.revertedWithCustomError(dao, "NotMember");
      await expect(
        outsider.sendTransaction({ to: daoAddr, value: eth("1.0") })
      ).to.be.revertedWithCustomError(dao, "NotMember");
    });
  });

  describe("Required Spec Test Cases (1–8)", function () {
    it("1. Authorized member creates a proposal -> stored and retrievable", async function () {
      const { dao, members, outsider, recipient } = await deployFixture(3);
      const tx = await dao
        .connect(members[0])
        .createProposal(recipient.address, eth("0.5"), "Buy club snacks");
      const block = await ethers.provider.getBlock(tx.blockNumber!);
      const expectedDeadline = BigInt(block!.timestamp + VOTING_DURATION);

      await expect(tx)
        .to.emit(dao, "ProposalCreated")
        .withArgs(0, members[0].address, recipient.address, eth("0.5"), "Buy club snacks", expectedDeadline);

      expect(await dao.getProposalCount()).to.equal(1);
      const p = await dao.getProposal(0);
      expect(p.recipient).to.equal(recipient.address);
      expect(p.amount).to.equal(eth("0.5"));
      expect(p.description).to.equal("Buy club snacks");
      expect(p.yesVotes).to.equal(0);
      expect(p.noVotes).to.equal(0);
      expect(p.deadline).to.equal(expectedDeadline);
      expect(p.executed).to.equal(false);
      expect(await dao.getProposalStatus(0)).to.equal(0); // Active

      await expect(
        dao.connect(outsider).createProposal(recipient.address, eth("0.5"), "Unauthorized")
      ).to.be.revertedWithCustomError(dao, "NotMember");
    });

    it("2. Unauthorized wallet attempts to vote -> transaction is rejected", async function () {
      const { dao, members, outsider, recipient } = await deployFixture(3);
      await createAndVote(dao, members[0], recipient.address, eth("0.5"), "Event budget");

      await expect(dao.connect(outsider).vote(0, true)).to.be.revertedWithCustomError(
        dao,
        "NotMember"
      );
    });

    it("3. Member votes twice -> second vote is rejected", async function () {
      const { dao, members, recipient } = await deployFixture(3);
      await createAndVote(dao, members[0], recipient.address, eth("0.5"), "Venue deposit");

      await expect(dao.connect(members[0]).vote(0, true))
        .to.emit(dao, "VoteCast")
        .withArgs(0, members[0].address, true, 1, 0);
      expect(await dao.hasVoted(0, members[0].address)).to.equal(true);

      await expect(dao.connect(members[0]).vote(0, false)).to.be.revertedWithCustomError(
        dao,
        "AlreadyVoted"
      );
    });

    it("4. Proposal receives enough approval votes -> status becomes Approved after deadline", async function () {
      const { dao, members, recipient } = await deployFixture(4); // 4 members -> requires 3 (> 50%)
      await createAndVote(dao, members[0], recipient.address, eth("1.0"), "Lab hardware", [
        members[0],
        members[1],
        members[2],
      ]);
      await expect(dao.connect(members[3]).vote(0, false))
        .to.emit(dao, "VoteCast")
        .withArgs(0, members[3].address, false, 3, 1);

      const p = await dao.getProposal(0);
      expect(p.yesVotes).to.equal(3);
      expect(p.noVotes).to.equal(1);
      expect(await dao.getProposalStatus(0)).to.equal(0); // Active before deadline

      await time.increaseTo(p.deadline);
      expect(await dao.getProposalStatus(0)).to.equal(1); // Approved after deadline
    });

    it("5. Approved proposal is executed -> ETH transfers to recipient (permissionless)", async function () {
      const { dao, members, outsider, recipient } = await deployFixture(3);
      await dao.connect(members[0]).deposit({ value: eth("2.0") });
      await createAndVote(
        dao,
        members[0],
        recipient.address,
        eth("1.0"),
        "Hackathon prize",
        [members[0], members[1]],
        true
      );

      const tx = dao.connect(outsider).executeProposal(0);
      await expect(tx)
        .to.emit(dao, "ProposalExecuted")
        .withArgs(0, outsider.address, recipient.address, eth("1.0"));
      await expect(tx).to.changeEtherBalances([dao, recipient], [-eth("1.0"), eth("1.0")]);

      expect(await dao.getTreasuryBalance()).to.equal(eth("1.0"));
      expect((await dao.getProposal(0)).executed).to.equal(true);
      expect(await dao.getProposalStatus(0)).to.equal(3); // Executed
    });

    it("6. Proposal lacks sufficient approvals (including 50% tie) -> cannot be executed", async function () {
      const { dao, members, recipient } = await deployFixture(4); // 4 members -> requires 3
      await dao.connect(members[0]).deposit({ value: eth("2.0") });
      await createAndVote(
        dao,
        members[0],
        recipient.address,
        eth("0.5"),
        "Tie vote test",
        [members[0], members[1]],
        true
      );

      expect(await dao.getProposalStatus(0)).to.equal(2); // Rejected
      await expect(dao.executeProposal(0)).to.be.revertedWithCustomError(dao, "QuorumNotReached");
    });

    it("7. Treasury has insufficient ETH -> execution fails safely and can retry after top-up", async function () {
      const { dao, members, recipient } = await deployFixture(3);
      await dao.connect(members[0]).deposit({ value: eth("0.5") });
      await createAndVote(
        dao,
        members[0],
        recipient.address,
        eth("2.0"),
        "Large grant",
        [members[0], members[1]],
        true
      );

      await expect(dao.executeProposal(0)).to.be.revertedWithCustomError(
        dao,
        "InsufficientTreasuryBalance"
      );
      expect((await dao.getProposal(0)).executed).to.equal(false);

      await dao.connect(members[1]).deposit({ value: eth("1.5") });
      await expect(() => dao.executeProposal(0)).to.changeEtherBalances(
        [dao, recipient],
        [-eth("2.0"), eth("2.0")]
      );
    });

    it("8. Already-executed proposal is triggered again -> duplicate transfer is prevented", async function () {
      const { dao, members, recipient } = await deployFixture(3);
      await dao.connect(members[0]).deposit({ value: eth("2.0") });
      await createAndVote(
        dao,
        members[0],
        recipient.address,
        eth("0.5"),
        "One-time payout",
        [members[0], members[1]],
        true
      );

      await dao.executeProposal(0);
      await expect(dao.executeProposal(0)).to.be.revertedWithCustomError(dao, "AlreadyExecuted");
      expect(await dao.getTreasuryBalance()).to.equal(eth("1.5"));
    });
  });

  describe("Edge Cases, Security & Keeper Automation", function () {
    it("enforces timing rules and input validation", async function () {
      const { dao, members, recipient } = await deployFixture(3);

      await expect(
        dao.connect(members[0]).createProposal(ethers.ZeroAddress, 1, "Bad recipient")
      ).to.be.revertedWithCustomError(dao, "InvalidRecipient");
      await expect(
        dao.connect(members[0]).createProposal(await dao.getAddress(), 1, "Self recipient")
      ).to.be.revertedWithCustomError(dao, "InvalidRecipient");
      await expect(
        dao.connect(members[0]).createProposal(recipient.address, 0, "Zero amount")
      ).to.be.revertedWithCustomError(dao, "InvalidAmount");
      await expect(
        dao.connect(members[0]).createProposal(recipient.address, 1, "")
      ).to.be.revertedWithCustomError(dao, "EmptyDescription");
      await expect(dao.getProposal(99)).to.be.revertedWithCustomError(dao, "ProposalNotFound");

      await dao.connect(members[0]).deposit({ value: eth("1.0") });
      await createAndVote(dao, members[0], recipient.address, eth("0.2"), "Timing check", [
        members[0],
        members[1],
      ]);

      await expect(dao.executeProposal(0)).to.be.revertedWithCustomError(
        dao,
        "VotingStillActive"
      );

      await time.increaseTo((await dao.getProposal(0)).deadline);
      await expect(dao.connect(members[2]).vote(0, true)).to.be.revertedWithCustomError(
        dao,
        "VotingClosed"
      );
    });

    it("blocks cross-proposal reentrancy and handles ETH-rejecting recipients safely", async function () {
      const { dao, members } = await deployFixture(3);
      const Attacker = await ethers.getContractFactory("ReentrancyAttacker");
      const attacker = await Attacker.deploy(await dao.getAddress());
      await attacker.waitForDeployment();
      const attackerAddr = await attacker.getAddress();

      await dao.connect(members[0]).deposit({ value: eth("3.0") });
      await createAndVote(dao, members[0], attackerAddr, eth("1.0"), "Proposal 0", [
        members[0],
        members[1],
      ]);
      await createAndVote(
        dao,
        members[0],
        attackerAddr,
        eth("1.0"),
        "Proposal 1",
        [members[0], members[1]],
        true
      );

      // While executing #0, attacker tries to re-enter approved #1 (tests ReentrancyGuard)
      await attacker.setTarget(1, true, false);
      await dao.executeProposal(0);
      expect(await attacker.reentryAttempted()).to.equal(true);
      expect(await attacker.reentrySucceeded()).to.equal(false);
      expect((await dao.getProposal(1)).executed).to.equal(false);
      expect(await ethers.provider.getBalance(attackerAddr)).to.equal(eth("1.0"));

      await attacker.setTarget(1, false, true);
      await expect(dao.executeProposal(1)).to.be.revertedWithCustomError(dao, "TransferFailed");
    });

    it("keeper executes funded approved proposals, skips underfunded ones, and caps retries", async function () {
      const { dao, members, recipient } = await deployFixture(3);
      const Attacker = await ethers.getContractFactory("ReentrancyAttacker");
      const refusing = await Attacker.deploy(await dao.getAddress());
      await refusing.waitForDeployment();
      await refusing.setTarget(0, false, true);

      await dao.connect(members[0]).deposit({ value: eth("1.0") });
      const voters = [members[0], members[1]];
      await createAndVote(dao, members[0], await refusing.getAddress(), eth("0.2"), "Refuses ETH", voters);
      await createAndVote(dao, members[0], recipient.address, eth("0.4"), "Funded", voters);
      await createAndVote(dao, members[0], recipient.address, eth("5.0"), "Underfunded", voters, true);

      const failedAttempts = new Map<number, number>();
      const opts = { failedAttempts, maxRetries: 2, log: () => {} };

      expect(await executeApprovedProposals(dao, opts)).to.deep.equal([1]);
      expect(failedAttempts.get(0)).to.equal(1);
      expect((await dao.getProposal(1)).executed).to.equal(true);
      expect((await dao.getProposal(2)).executed).to.equal(false);

      // Hits maxRetries on #0 and stops retrying thereafter
      await executeApprovedProposals(dao, opts);
      expect(failedAttempts.get(0)).to.equal(2);
      await executeApprovedProposals(dao, opts);
      expect(failedAttempts.get(0)).to.equal(2);
    });
  });
});
