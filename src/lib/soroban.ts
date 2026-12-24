import freighter from "@stellar/freighter-api"
import {
  CONTRACT_ERROR_MESSAGES,
  ContractErrorCode,
  ContractInvocationError,
  CrowdfundClient,
  FactoryClient,
  SorobanClient,
  fromTokenUnits,
  toTokenUnits,
  type FactoryCampaignStatus,
  type Milestone,
} from "@stellar-raise/sdk"
import { isFlagEnabled } from "@/lib/feature-flags"

export { ContractErrorCode, ContractInvocationError }

export interface Campaign {
  id: string
  title: string
  description: string
  raised: number
  goal: number
  deadline: string
  image: string
  /**
   * The Soroban contract address (or escrow account) that receives pledge
   * payments for this campaign. Used by the activity feed to query on-chain
   * payment history via Horizon. May be undefined for legacy/mock data.
   */
  contractAddress?: string
  /** Owner's Stellar address. Not yet returned by the deployed contract. */
  owner?: string
  /** ISO timestamp of when the campaign reached its goal, used to gate a dispute grace period (Issue 34). Not yet returned by the deployed contract. */
  fundedAt?: string
  /** Cumulative amount the owner has withdrawn so far. Not yet tracked on-chain. */
  withdrawnAmount?: number
}

function getRpcUrl(): string {
  const url = process.env.NEXT_PUBLIC_SOROBAN_RPC_URL
  if (!url) {
    throw new Error(
      "NEXT_PUBLIC_SOROBAN_RPC_URL is not defined. Please set it in your environment variables."
    )
  }
  return url
}

function getContractId(): string {
  const id = process.env.NEXT_PUBLIC_CONTRACT_ID
  if (!id) {
    throw new Error(
      "NEXT_PUBLIC_CONTRACT_ID is not defined. Please set it in your environment variables."
    )
  }
  return id
}

type SupportedNetwork = "testnet" | "mainnet" | "futurenet" | "local"

export function inferStellarNetwork(): SupportedNetwork {
  const explicit = process.env.NEXT_PUBLIC_STELLAR_NETWORK?.toLowerCase()
  if (
    explicit === "mainnet" ||
    explicit === "futurenet" ||
    explicit === "testnet" ||
    explicit === "local"
  ) {
    return explicit
  }
  const passphrase = process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ?? ""
  if (passphrase.includes("Public Global Stellar Network")) return "mainnet"
  if (passphrase.includes("Test SDF Future Network")) return "futurenet"
  if (passphrase.includes("Standalone Network")) return "local"
  return "testnet"
}

export function createSorobanClient(): SorobanClient {
  return new SorobanClient({
    network: inferStellarNetwork(),
    rpcUrl: getRpcUrl(),
    networkPassphrase: process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE || undefined,
  })
}

async function signWithFreighter(
  xdr: string,
  { networkPassphrase }: { networkPassphrase: string }
): Promise<string> {
  const result = await freighter.signTransaction(xdr, { networkPassphrase })
  if (result.error) {
    const msg =
      typeof result.error === "string"
        ? result.error
        : typeof result.error === "object" && result.error !== null && "message" in result.error
          ? String((result.error as { message: unknown }).message)
          : String(result.error)
    throw new Error(msg)
  }
  return result.signedTxXdr
}

/**
 * Formats an unknown error (including `ContractInvocationError` from `@stellar-raise/sdk`)
 * into a human-readable string suitable for modal error states.
 */
export function formatContractError(err: unknown): string {
  if (err instanceof ContractInvocationError) {
    if (err.code !== undefined && err.code in CONTRACT_ERROR_MESSAGES) {
      return CONTRACT_ERROR_MESSAGES[err.code]
    }
    return err.message
  }
  return err instanceof Error ? err.message : String(err)
}

export async function contributeToCampaign(
  contractAddress: string,
  contributor: string,
  amountXlm: string | number
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildContributeTx(
    contributor,
    toTokenUnits(amountXlm)
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function withdrawFromCampaign(
  contractAddress: string,
  creator: string
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildWithdrawTx(creator)
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function claimCampaignRefund(
  contractAddress: string,
  contributor: string
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildRefundSingleTx(contributor)
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function getUserContribution(
  contractAddress: string,
  contributor: string
): Promise<number> {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const raw = await crowdfund.contribution(contributor)
  return Number(fromTokenUnits(raw))
}

export async function pledgeToCampaign(
  contractAddress: string,
  pledger: string,
  amountXlm: string | number
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildPledgeTx(pledger, toTokenUnits(amountXlm))
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function collectCampaignPledges(
  contractAddress: string,
  caller: string
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildCollectPledgesTx(caller)
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function createCampaignViaFactory(params: {
  factoryAddress?: string
  creator: string
  token?: string
  goalXlm: string | number
  deadlineUnix: number
  wasmHash?: string
  minContributionXlm: string | number
  bonusGoalXlm?: string | number
  bonusGoalDescription?: string
}) {
  const factoryAddress =
    params.factoryAddress || process.env.NEXT_PUBLIC_FACTORY_CONTRACT_ID || ""
  const tokenAddress =
    params.token || process.env.NEXT_PUBLIC_TOKEN_CONTRACT_ID || ""
  const wasmHash =
    params.wasmHash || process.env.NEXT_PUBLIC_CROWDFUND_WASM_HASH || ""
  if (!factoryAddress) {
    throw new Error("Factory contract ID is not configured (NEXT_PUBLIC_FACTORY_CONTRACT_ID).")
  }
  if (!tokenAddress) {
    throw new Error("Token contract ID is not configured (NEXT_PUBLIC_TOKEN_CONTRACT_ID).")
  }
  if (!wasmHash) {
    throw new Error("Crowdfund WASM hash is not configured (NEXT_PUBLIC_CROWDFUND_WASM_HASH).")
  }
  const client = createSorobanClient()
  const factory = new FactoryClient(factoryAddress, client)
  const builtTx = await factory.buildCreateCampaignTx({
    creator: params.creator,
    token: tokenAddress,
    goal: toTokenUnits(params.goalXlm),
    deadline: BigInt(params.deadlineUnix),
    wasmHash,
    minContribution: toTokenUnits(params.minContributionXlm),
    bonusGoal:
      params.bonusGoalXlm !== undefined && params.bonusGoalXlm !== ""
        ? toTokenUnits(params.bonusGoalXlm)
        : undefined,
    bonusGoalDescription: params.bonusGoalDescription || undefined,
  })
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function setFactoryCampaignStatus(
  admin: string,
  campaignAddress: string,
  status: FactoryCampaignStatus,
  factoryAddress?: string
) {
  const resolvedFactory =
    factoryAddress || process.env.NEXT_PUBLIC_FACTORY_CONTRACT_ID || ""
  if (!resolvedFactory) {
    throw new Error("Factory contract ID is not configured.")
  }
  const client = createSorobanClient()
  const factory = new FactoryClient(resolvedFactory, client)
  const builtTx = await factory.buildSetCampaignStatusTx(
    admin,
    campaignAddress,
    status
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function updateCampaignMetadata(
  contractAddress: string,
  creator: string,
  params: { title?: string; description?: string; socials?: string }
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildUpdateMetadataTx(creator, params)
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function addCampaignRoadmapItem(
  contractAddress: string,
  creator: string,
  dateUnix: number,
  description: string
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildAddRoadmapItemTx(
    creator,
    BigInt(dateUnix),
    description
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function addCampaignStretchGoal(
  contractAddress: string,
  creator: string,
  milestoneXlm: string | number
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildAddStretchGoalTx(
    creator,
    toTokenUnits(milestoneXlm)
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function getCampaignMilestones(
  contractAddress: string
): Promise<Milestone[]> {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  return crowdfund.milestones()
}

export async function proposeCampaignMilestones(
  contractAddress: string,
  creator: string,
  items: Array<{ description: string; amountXlm: string | number }>
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildProposeMilestonesTx(
    creator,
    items.map((item) => ({
      description: item.description,
      amount: toTokenUnits(item.amountXlm),
    }))
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function voteOnMilestone(
  contractAddress: string,
  voter: string,
  milestoneId: number,
  approve: boolean
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildVoteMilestoneTx(
    voter,
    milestoneId,
    approve
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function finalizeMilestoneVote(
  contractAddress: string,
  caller: string,
  milestoneId: number
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildFinalizeMilestoneVoteTx(
    caller,
    milestoneId
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function releaseMilestone(
  contractAddress: string,
  creator: string,
  milestoneId: number
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildReleaseMilestoneTx(creator, milestoneId)
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function claimMilestoneRefund(
  contractAddress: string,
  contributor: string,
  milestoneId: number
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildClaimMilestoneRefundTx(
    contributor,
    milestoneId
  )
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function claimCampaignNft(
  contractAddress: string,
  contributor: string
) {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  const builtTx = await crowdfund.buildClaimNftTx(contributor)
  return client.signAndSubmit(builtTx, signWithFreighter)
}

export async function hasClaimedNft(
  contractAddress: string,
  contributor: string
): Promise<boolean> {
  const client = createSorobanClient()
  const crowdfund = new CrowdfundClient(contractAddress, client)
  return crowdfund.nftClaimed(contributor)
}

interface RawCampaign {
  title: string
  description: string
  raised: number
  goal: number
  deadline: number
  image: string
  /** Contract address receiving pledges, if returned by the contract. */
  contract_address?: string
  owner?: string
  fundedAt?: number
  withdrawnAmount?: number
}

/**
 * Fetches active campaigns from the deployed Soroban factory & crowdfund contracts
 * using `@stellar-raise/sdk` (`FactoryClient` + `CrowdfundClient`).
 */
async function getCampaignsLegacy(): Promise<Campaign[]> {
  const factoryId = getContractId()
  const client = createSorobanClient()
  const factory = new FactoryClient(factoryId, client)

  const PAGE_SIZE = 50
  const addresses: string[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await factory.activeCampaignsPage(offset, PAGE_SIZE)
    addresses.push(...page)
    if (page.length < PAGE_SIZE) break
  }

  const campaigns = await Promise.all(
    addresses.map(async (contractAddress, index): Promise<Campaign> => {
      const crowdfund = new CrowdfundClient(contractAddress, client)
      const [stats, title, description, deadline] = await Promise.all([
        crowdfund.getStats(),
        crowdfund.title(),
        crowdfund.description(),
        crowdfund.deadline(),
      ])

      return {
        id: String(index + 1),
        title,
        description,
        raised: Number(fromTokenUnits(stats.total_raised)),
        goal: Number(fromTokenUnits(stats.goal)),
        deadline: new Date(Number(deadline) * 1000).toISOString(),
        image: "",
        contractAddress,
      }
    })
  )

  return campaigns
}

/**
 * Fetches all campaigns using the **new indexer** endpoint.
 *
 * This is the Issue-49 migration path. It calls a Soroban indexer
 * endpoint (via NEXT_PUBLIC_INDEXER_URL) that returns pre-processed
 * campaign data, avoiding direct RPC simulation.
 *
 * Exposed as a separate function so it can be A/B tested behind the
 * "indexer-migration" feature flag.
 */
export async function getCampaignsFromIndexer(): Promise<Campaign[]> {
  const indexerUrl = process.env.NEXT_PUBLIC_INDEXER_URL
  if (!indexerUrl) {
    throw new Error(
      "NEXT_PUBLIC_INDEXER_URL is not defined. Set it to use the indexer-based campaign fetch."
    )
  }

  const contractId = getContractId()

  const response = await fetch(
    `${indexerUrl}/contracts/${contractId}/campaigns`,
    { headers: { Accept: "application/json" } }
  )

  if (!response.ok) {
    throw new Error(
      `Indexer responded with ${response.status}: ${response.statusText}. ` +
      "Falling back to the legacy RPC path is recommended until the indexer is stable."
    )
  }

  const rawCampaigns: RawCampaign[] = await response.json()

  const campaigns: Campaign[] = rawCampaigns.map((raw, index) => ({
    id: String(index + 1),
    title: raw.title,
    description: raw.description,
    raised: Number(raw.raised),
    goal: Number(raw.goal),
    deadline: new Date(Number(raw.deadline) * 1000).toISOString(),
    image: raw.image || "",
    contractAddress: raw.contract_address,
    owner: raw.owner,
    fundedAt:
      raw.fundedAt !== undefined
        ? new Date(Number(raw.fundedAt) * 1000).toISOString()
        : undefined,
    withdrawnAmount:
      raw.withdrawnAmount !== undefined ? Number(raw.withdrawnAmount) : undefined,
  }))

  return campaigns
}

/**
 * Fetches all campaigns from the deployed Soroban crowdfunding contracts.
 *
 * Automatically selects the data-fetching strategy based on the
 * `indexer-migration` feature flag:
 * - **Flag enabled:** uses the new indexer endpoint (Issue 49).
 * - **Flag disabled:** uses `@stellar-raise/sdk` (`FactoryClient` + `CrowdfundClient`).
 *
 * @param walletAddress - Optional wallet address used for percentage-rollout
 *                        bucketing so the same user sees a consistent path.
 */
export async function getCampaigns(
  walletAddress?: string | null
): Promise<Campaign[]> {
  const useIndexer = isFlagEnabled("indexer-migration", walletAddress)

  if (useIndexer) {
    try {
      return await getCampaignsFromIndexer()
    } catch (err) {
      // If the indexer path fails during rollout, degrade gracefully
      // to the RPC path rather than breaking the page for the user.
      console.warn(
        "[FeatureFlag] indexer-migration: indexer fetch failed, falling back to RPC.",
        err
      )
    }
  }

  return getCampaignsLegacy()
}
