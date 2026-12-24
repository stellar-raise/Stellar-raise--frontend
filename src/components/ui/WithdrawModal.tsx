"use client"

import React, { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, CheckCircle2, AlertCircle, Loader2, Landmark } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useWallet } from "@/context/WalletContext"
import { useTranslations } from "next-intl"
import { useDialogA11y } from "@/lib/useDialogA11y"
import { splitWithdrawal, getMaxSingleWithdrawalFromRemaining, PLATFORM_FEE_BPS } from "@/lib/withdrawal"

interface WithdrawModalProps {
  isOpen: boolean
  onClose: () => void
  campaignTitle: string
  /** On-chain Soroban crowdfund contract address. When omitted, falls back to simulated withdrawal flow. */
  contractAddress?: string
  /** Remaining balance not yet withdrawn, minus any prior withdrawals. */
  remainingBalance: number
  onWithdrawSuccess: (amount: number) => void
}

type TxState = "idle" | "processing" | "success" | "error"

export function WithdrawModal({
  isOpen,
  onClose,
  campaignTitle,
  contractAddress,
  remainingBalance,
  onWithdrawSuccess,
}: WithdrawModalProps) {
  const { address } = useWallet()
  const t = useTranslations("WithdrawModal")
  const maxSingleWithdrawal = getMaxSingleWithdrawalFromRemaining(remainingBalance)
  const [amount, setAmount] = useState<string>(String(maxSingleWithdrawal || remainingBalance))
  const [txState, setTxState] = useState<TxState>("idle")
  const [errorMessage, setErrorMessage] = useState<string>("")
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOnChainFullWithdraw = Boolean(contractAddress)

  useEffect(() => {
    if (isOpen) {
      setAmount(String(maxSingleWithdrawal || remainingBalance))
      setErrorMessage("")
      setTxState("idle")
    }
  }, [isOpen, maxSingleWithdrawal, remainingBalance])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [])

  const numericAmount = isOnChainFullWithdraw ? remainingBalance : Number(amount)
  const isValidAmount = isOnChainFullWithdraw
    ? remainingBalance > 0
    : amount !== "" &&
      !isNaN(numericAmount) &&
      numericAmount > 0 &&
      numericAmount <= maxSingleWithdrawal

  const { netAmount, feeAmount } = splitWithdrawal(isValidAmount ? numericAmount : 0)

  const handleWithdraw = async () => {
    if (!address) {
      setTxState("error")
      setErrorMessage(t("connect_required"))
      return
    }
    if (!isValidAmount) {
      setTxState("error")
      setErrorMessage(t("invalid_amount", { max: maxSingleWithdrawal.toLocaleString() }))
      return
    }

    setTxState("processing")
    setErrorMessage("")

    try {
      const withdrawAmount = isOnChainFullWithdraw ? remainingBalance : numericAmount
      if (contractAddress) {
        const { withdrawFromCampaign } = await import("@/lib/soroban")
        await withdrawFromCampaign(contractAddress, address)
      } else {
        // Fallback simulation for demo/mock campaigns without a deployed contract address
        await new Promise((resolve) => setTimeout(resolve, 2500))
      }

      setTxState("success")
      onWithdrawSuccess(withdrawAmount)

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
      closeTimerRef.current = setTimeout(() => {
        setTxState("idle")
        onClose()
      }, 3000)
    } catch (err) {
      setTxState("error")
      const { formatContractError } = await import("@/lib/soroban")
      setErrorMessage(formatContractError(err) || t("error_fallback"))
    }
  }

  const handleClose = () => {
    if (txState === "processing") return
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setTxState("idle")
    onClose()
  }

  const containerRef = useDialogA11y(isOpen, handleClose)

  return (
    <AnimatePresence>
      {isOpen && (
        <React.Fragment>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
          />

          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              ref={containerRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="withdraw-modal-title"
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-md bg-card border border-card-border rounded-2xl shadow-2xl p-6 pointer-events-auto focus:outline-none"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 id="withdraw-modal-title" className="text-xl font-bold text-foreground">
                  {t("title")}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleClose}
                  disabled={txState === "processing"}
                  className="rounded-full"
                  aria-label={t("close_label")}
                >
                  <X className="w-5 h-5 text-foreground/60" aria-hidden="true" />
                </Button>
              </div>

              {txState === "success" ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", bounce: 0.5 }}
                    className="w-16 h-16 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mb-4"
                  >
                    <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                  </motion.div>
                  <h3 className="text-2xl font-bold mb-2">{t("success_title")}</h3>
                  <p className="text-foreground/70">
                    {t("success_message", {
                      amount: netAmount.toLocaleString(),
                      campaign: campaignTitle,
                    })}
                  </p>
                </div>
              ) : txState === "error" ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-16 h-16 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mb-4"
                  >
                    <AlertCircle className="w-8 h-8" aria-hidden="true" />
                  </motion.div>
                  <h3 className="text-2xl font-bold mb-2">{t("error_title")}</h3>
                  <p className="text-foreground/70 mb-6">{errorMessage}</p>
                  <Button variant="outline" onClick={() => setTxState("idle")} className="w-full">
                    {t("try_again")}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3 bg-primary/10 border border-primary/20 rounded-xl px-4 py-3">
                    <Landmark className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-sm text-foreground/80">
                      {t("cap_notice", {
                        max: maxSingleWithdrawal.toLocaleString(),
                        remaining: remainingBalance.toLocaleString(),
                      })}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="withdraw-amount" className="text-sm font-medium">
                      {t("amount_label")}
                    </label>
                    <div className="relative">
                      <input
                        id="withdraw-amount"
                        type="number"
                        dir="ltr"
                        value={isOnChainFullWithdraw ? String(remainingBalance) : amount}
                        onChange={(e) => setAmount(e.target.value)}
                        readOnly={isOnChainFullWithdraw}
                        className="w-full bg-background border border-card-border rounded-xl px-4 py-3 text-lg font-medium outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors read-only:opacity-80 read-only:cursor-not-allowed"
                        min="0"
                        max={isOnChainFullWithdraw ? remainingBalance : maxSingleWithdrawal}
                        disabled={txState === "processing"}
                      />
                      <div className="absolute end-4 top-1/2 -translate-y-1/2 font-bold text-foreground/50">
                        XLM
                      </div>
                    </div>
                  </div>

                  <div className="bg-background/50 border border-card-border rounded-xl px-4 py-3 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-foreground/60">{t("gross_amount")}</span>
                      <span className="font-semibold text-foreground" dir="ltr">
                        {(isValidAmount ? numericAmount : 0).toLocaleString()} XLM
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-foreground/60">
                        {t("platform_fee", { rate: (PLATFORM_FEE_BPS / 100).toFixed(2) })}
                      </span>
                      <span className="font-semibold text-red-400" dir="ltr">
                        -{feeAmount.toLocaleString()} XLM
                      </span>
                    </div>
                    <div className="flex justify-between text-sm border-t border-card-border pt-2">
                      <span className="text-foreground/60">{t("you_receive")}</span>
                      <span className="font-semibold text-primary" dir="ltr">
                        {netAmount.toLocaleString()} XLM
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-foreground/60">
                    {t("wallet_notice", { campaign: campaignTitle })}{" "}
                    {address ? (
                      <span className="font-mono text-foreground/80" dir="ltr">
                        {address.substring(0, 5)}...{address.substring(address.length - 4)}
                      </span>
                    ) : (
                      t("wallet_fallback")
                    )}
                    .
                  </p>

                  <Button
                    onClick={handleWithdraw}
                    disabled={txState === "processing" || !isValidAmount}
                    className="w-full h-12 text-lg mt-2 shadow-primary/30"
                  >
                    {txState === "processing" ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        {t("confirming")}
                      </span>
                    ) : (
                      t("confirm_withdrawal")
                    )}
                  </Button>
                </div>
              )}
            </motion.div>
          </div>
        </React.Fragment>
      )}
    </AnimatePresence>
  )
}
