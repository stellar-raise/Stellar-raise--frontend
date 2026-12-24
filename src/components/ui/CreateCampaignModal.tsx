"use client"

import React, { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Rocket, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useWallet } from "@/context/WalletContext"
import { useDialogA11y } from "@/lib/useDialogA11y"

interface CreateCampaignModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: () => void
}

type TxState = "idle" | "processing" | "success" | "error"

export function CreateCampaignModal({
  isOpen,
  onClose,
  onCreated,
}: CreateCampaignModalProps) {
  const { address } = useWallet()
  const [goalXlm, setGoalXlm] = useState("1000")
  const [minContributionXlm, setMinContributionXlm] = useState("10")
  const [deadlineDate, setDeadlineDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 16)
  })
  const [bonusGoalXlm, setBonusGoalXlm] = useState("")
  const [bonusGoalDescription, setBonusGoalDescription] = useState("")
  const [txState, setTxState] = useState<TxState>("idle")
  const [errorMessage, setErrorMessage] = useState("")

  const handleClose = () => {
    if (txState === "processing") return
    setTxState("idle")
    setErrorMessage("")
    onClose()
  }

  const containerRef = useDialogA11y(isOpen, handleClose)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!address) {
      setTxState("error")
      setErrorMessage("Connect your Freighter wallet to deploy a campaign.")
      return
    }
    const deadlineUnix = Math.floor(new Date(deadlineDate).getTime() / 1000)
    if (!Number.isFinite(deadlineUnix) || deadlineUnix <= Math.floor(Date.now() / 1000)) {
      setTxState("error")
      setErrorMessage("Deadline must be in the future.")
      return
    }

    setTxState("processing")
    setErrorMessage("")
    try {
      const { createCampaignViaFactory } = await import("@/lib/soroban")
      await createCampaignViaFactory({
        creator: address,
        goalXlm,
        deadlineUnix,
        minContributionXlm,
        bonusGoalXlm: bonusGoalXlm || undefined,
        bonusGoalDescription: bonusGoalDescription || undefined,
      })
      setTxState("success")
      onCreated?.()
    } catch (err) {
      setTxState("error")
      const { formatContractError } = await import("@/lib/soroban")
      setErrorMessage(formatContractError(err) || "Failed to deploy campaign.")
    }
  }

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
              aria-labelledby="create-campaign-title"
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-lg bg-card border border-card-border rounded-2xl shadow-2xl p-6 pointer-events-auto focus:outline-none"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2">
                  <Rocket className="w-5 h-5 text-primary" aria-hidden="true" />
                  <h2 id="create-campaign-title" className="text-xl font-bold text-foreground">
                    Launch New Campaign
                  </h2>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleClose}
                  disabled={txState === "processing"}
                  aria-label="Close create campaign modal"
                >
                  <X className="w-5 h-5 text-foreground/60" aria-hidden="true" />
                </Button>
              </div>

              {txState === "success" ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <CheckCircle2 className="w-12 h-12 text-green-500 mb-3" />
                  <h3 className="text-xl font-bold mb-2">Campaign Deployed!</h3>
                  <p className="text-sm text-foreground/70 mb-6">
                    Your campaign contract has been deployed via the Soroban Factory.
                  </p>
                  <Button onClick={handleClose} className="w-full">
                    Done
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {txState === "error" && (
                    <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl px-4 py-3 text-sm">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="create-goal" className="text-sm font-medium">
                        Funding Goal (XLM)
                      </label>
                      <input
                        id="create-goal"
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={goalXlm}
                        onChange={(e) => setGoalXlm(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="create-min" className="text-sm font-medium">
                        Min Contribution (XLM)
                      </label>
                      <input
                        id="create-min"
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={minContributionXlm}
                        onChange={(e) => setMinContributionXlm(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="create-deadline" className="text-sm font-medium">
                      Deadline (UTC)
                    </label>
                    <input
                      id="create-deadline"
                      type="datetime-local"
                      required
                      value={deadlineDate}
                      onChange={(e) => setDeadlineDate(e.target.value)}
                      className="w-full bg-background border border-card-border rounded-xl px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="create-bonus-goal" className="text-sm font-medium">
                        Bonus Goal (Optional XLM)
                      </label>
                      <input
                        id="create-bonus-goal"
                        type="number"
                        min="1"
                        step="any"
                        value={bonusGoalXlm}
                        onChange={(e) => setBonusGoalXlm(e.target.value)}
                        placeholder="e.g. 2000"
                        className="w-full bg-background border border-card-border rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="create-bonus-desc" className="text-sm font-medium">
                        Bonus Goal Description
                      </label>
                      <input
                        id="create-bonus-desc"
                        type="text"
                        value={bonusGoalDescription}
                        onChange={(e) => setBonusGoalDescription(e.target.value)}
                        placeholder="Stretch reward"
                        className="w-full bg-background border border-card-border rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={txState === "processing"}
                    className="w-full h-11 bg-primary-hover text-white"
                  >
                    {txState === "processing" ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Deploying Contract...
                      </span>
                    ) : (
                      "Deploy Campaign"
                    )}
                  </Button>
                </form>
              )}
            </motion.div>
          </div>
        </React.Fragment>
      )}
    </AnimatePresence>
  )
}
