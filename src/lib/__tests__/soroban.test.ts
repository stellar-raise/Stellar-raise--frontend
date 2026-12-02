// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  ContractErrorCode,
  ContractInvocationError,
  formatContractError,
  getCampaigns,
  getCampaignsFromIndexer,
  inferStellarNetwork,
} from "../soroban"

const mockActiveCampaignsPage = vi.fn()
const mockGetStats = vi.fn()
const mockTitle = vi.fn()
const mockDescription = vi.fn()
const mockDeadline = vi.fn()

vi.mock("@stellar-raise/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@stellar-raise/sdk")>()
  return {
    ...actual,
    FactoryClient: vi.fn().mockImplementation(() => ({
      activeCampaignsPage: mockActiveCampaignsPage,
    })),
    CrowdfundClient: vi.fn().mockImplementation(() => ({
      getStats: mockGetStats,
      title: mockTitle,
      description: mockDescription,
      deadline: mockDeadline,
    })),
  }
})

describe("soroban helpers", () => {
  const origEnv = { ...process.env }

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = {
      ...origEnv,
      NEXT_PUBLIC_SOROBAN_RPC_URL: "https://soroban-testnet.stellar.org",
      NEXT_PUBLIC_CONTRACT_ID: "CFACTORY123",
      NEXT_PUBLIC_INDEXER_URL: "https://indexer.example.com",
    }
    delete process.env.NEXT_PUBLIC_STELLAR_NETWORK
    delete process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE
    delete process.env.NEXT_PUBLIC_FEATURE_FLAGS
  })

  afterEach(() => {
    process.env = origEnv
    vi.unstubAllGlobals()
  })

  it("infers Stellar network from env vars", () => {
    expect(inferStellarNetwork()).toBe("testnet")

    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE =
      "Public Global Stellar Network ; September 2015"
    expect(inferStellarNetwork()).toBe("mainnet")

    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE =
      "Test SDF Future Network ; October 2022"
    expect(inferStellarNetwork()).toBe("futurenet")

    process.env.NEXT_PUBLIC_STELLAR_NETWORK = "local"
    expect(inferStellarNetwork()).toBe("local")
  })

  it("preserves contractAddress, owner, fundedAt, and withdrawnAmount from indexer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            title: "Solar Microgrid",
            description: "Clean energy",
            raised: 500,
            goal: 1000,
            deadline: 1800000000,
            image: "https://example.com/img.png",
            contract_address: "CCAMPAIGN1",
            owner: "GOWNER1",
            fundedAt: 1790000000,
            withdrawnAmount: 200,
          },
        ],
      })
    )

    const campaigns = await getCampaignsFromIndexer()
    expect(campaigns).toHaveLength(1)
    expect(campaigns[0]).toMatchObject({
      title: "Solar Microgrid",
      contractAddress: "CCAMPAIGN1",
      owner: "GOWNER1",
      withdrawnAmount: 200,
    })
    expect(campaigns[0].fundedAt).toBe(new Date(1790000000 * 1000).toISOString())
  })

  it("paginates active campaigns past 50 items in legacy RPC mode", async () => {
    const page1 = Array.from({ length: 50 }, (_, i) => `CCAMP_${i}`)
    const page2 = ["CCAMP_50", "CCAMP_51"]
    mockActiveCampaignsPage
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2)
    mockGetStats.mockResolvedValue({
      total_raised: BigInt(10_000_000),
      goal: BigInt(100_000_000),
    })
    mockTitle.mockResolvedValue("Campaign")
    mockDescription.mockResolvedValue("Description")
    mockDeadline.mockResolvedValue(BigInt(1800000000))

    const campaigns = await getCampaigns()
    expect(mockActiveCampaignsPage).toHaveBeenCalledTimes(2)
    expect(mockActiveCampaignsPage).toHaveBeenNthCalledWith(1, 0, 50)
    expect(mockActiveCampaignsPage).toHaveBeenNthCalledWith(2, 50, 50)
    expect(campaigns).toHaveLength(52)
    expect(campaigns[51].contractAddress).toBe("CCAMP_51")
  })

  it("formats ContractInvocationError and generic errors", () => {
    const err = new ContractInvocationError(
      "raw",
      ContractErrorCode.BelowMinimum
    )
    expect(formatContractError(err)).toMatch(/minimum/i)
    expect(formatContractError(new Error("boom"))).toBe("boom")
  })
})
