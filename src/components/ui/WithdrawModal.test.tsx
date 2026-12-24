import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import type { ReactNode } from "react"
import { describe, expect, it, vi, beforeEach } from "vitest"
import enMessages from "../../../messages/en.json"
import { WithdrawModal } from "./WithdrawModal"

function renderWithIntl(ui: ReactNode) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      {ui}
    </NextIntlClientProvider>
  )
}

const { withdrawFromCampaignMock } = vi.hoisted(() => ({
  withdrawFromCampaignMock: vi.fn(),
}))

vi.mock("@/context/WalletContext", () => ({
  useWallet: () => ({
    address: "GCREATOR1234567890",
    isConnecting: false,
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
  }),
}))

vi.mock("@/lib/soroban", () => ({
  withdrawFromCampaign: (...args: unknown[]) => withdrawFromCampaignMock(...args),
  formatContractError: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}))

describe("WithdrawModal", () => {
  beforeEach(() => {
    withdrawFromCampaignMock.mockReset()
  })

  it("displays read-only remainingBalance and withdraws full balance on-chain", async () => {
    withdrawFromCampaignMock.mockResolvedValue({ status: "SUCCESS" })
    const onWithdrawSuccess = vi.fn()

    renderWithIntl(
      <WithdrawModal
        isOpen={true}
        onClose={vi.fn()}
        campaignTitle="Solar Microgrid"
        contractAddress="CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM"
        remainingBalance={25000}
        onWithdrawSuccess={onWithdrawSuccess}
      />
    )

    const input = screen.getByLabelText(/amount to withdraw/i) as HTMLInputElement
    expect(input.readOnly).toBe(true)
    expect(input.value).toBe("25000")

    fireEvent.click(screen.getByRole("button", { name: /confirm withdrawal/i }))

    await waitFor(() => {
      expect(withdrawFromCampaignMock).toHaveBeenCalledWith(
        "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
        "GCREATOR1234567890"
      )
      expect(onWithdrawSuccess).toHaveBeenCalledWith(25000)
    })
  })

  it("shows formatted contract error on withdrawal failure", async () => {
    withdrawFromCampaignMock.mockRejectedValue(new Error("Campaign is still active."))

    renderWithIntl(
      <WithdrawModal
        isOpen={true}
        onClose={vi.fn()}
        campaignTitle="Solar Microgrid"
        contractAddress="CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM"
        remainingBalance={1000}
        onWithdrawSuccess={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: /confirm withdrawal/i }))

    await waitFor(() => {
      expect(screen.getByText(/campaign is still active/i)).toBeInTheDocument()
    })
  })
})
