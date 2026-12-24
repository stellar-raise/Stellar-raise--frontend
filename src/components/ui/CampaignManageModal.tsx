"use client"

import React, { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Settings2, CheckSquare, Award, Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useWallet } from "@/context/WalletContext"
import { useDialogA11y } from "@/lib/useDialogA11y"
import { fromTokenUnits, type Milestone } from "@stellar-raise/sdk"

interface CampaignManageModalProps {
  isOpen: boolean
  onClose: () => void
  campaignTitle: string
  contractAddress?: string
  isOwner?: boolean
  onUpdated?: () => void
}

type Tab = "manage" | "milestones" | "nft"

export function CampaignManageModal({
  isOpen,
  onClose,
  campaignTitle,
  contractAddress,
  isOwner = false,
  onUpdated,
}: CampaignManageModalProps) {
  const { address } = useWallet()
  const [tab, setTab] = useState<Tab>(isOwner ? "manage" : "milestones")
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  // Manage tab state
  const [newTitle, setNewTitle] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [newSocials, setNewSocials] = useState("")
  const [roadmapDesc, setRoadmapDesc] = useState("")
  const [roadmapDate, setRoadmapDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [stretchGoalXlm, setStretchGoalXlm] = useState("")

  // Milestones tab state
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [loadingMilestones, setLoadingMilestones] = useState(false)
  const [proposeDesc, setProposeDesc] = useState("")
  const [proposeAmount, setProposeAmount] = useState("")

  // NFT tab state
  const [nftClaimed, setNftClaimed] = useState<boolean | null>(null)

  const containerRef = useDialogA11y(isOpen, onClose)

  useEffect(() => {
    if (!isOpen || !contractAddress) return
    setFeedback(null)
    setLoadingMilestones(true)
    import("@/lib/soroban")
      .then(async (m) => {
        const list = await m.getCampaignMilestones(contractAddress).catch(() => [])
        setMilestones(list)
        if (address) {
          const claimed = await m.hasClaimedNft(contractAddress, address).catch(() => null)
          setNftClaimed(claimed)
        }
      })
      .finally(() => setLoadingMilestones(false))
  }, [isOpen, contractAddress, address])

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    if (!address || !contractAddress) {
      setFeedback({ type: "err", text: "Connect your wallet to a deployed campaign first." })
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      await fn()
      setFeedback({ type: "ok", text: successMsg })
      onUpdated?.()
    } catch (err) {
      const { formatContractError } = await import("@/lib/soroban")
      setFeedback({ type: "err", text: formatContractError(err) || "Action failed." })
    } finally {
      setBusy(false)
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
            onClick={onClose}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              ref={containerRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="manage-modal-title"
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-xl bg-card border border-card-border rounded-2xl shadow-2xl p-6 pointer-events-auto focus:outline-none max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 id="manage-modal-title" className="text-xl font-bold text-foreground">
                    {campaignTitle}
                  </h2>
                  <p className="text-xs text-foreground/60">On-chain Campaign Governance & Rewards</p>
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
                  <X className="w-5 h-5 text-foreground/60" />
                </Button>
              </div>

              <div className="flex gap-2 mb-5 border-b border-card-border pb-3">
                <Button
                  size="sm"
                  variant={tab === "manage" ? "default" : "outline"}
                  onClick={() => setTab("manage")}
                  className="gap-1.5"
                >
                  <Settings2 className="w-4 h-4" />
                  Manage
                </Button>
                <Button
                  size="sm"
                  variant={tab === "milestones" ? "default" : "outline"}
                  onClick={() => setTab("milestones")}
                  className="gap-1.5"
                >
                  <CheckSquare className="w-4 h-4" />
                  Milestones
                </Button>
                <Button
                  size="sm"
                  variant={tab === "nft" ? "default" : "outline"}
                  onClick={() => setTab("nft")}
                  className="gap-1.5"
                >
                  <Award className="w-4 h-4" />
                  Backer NFT
                </Button>
              </div>

              {feedback && (
                <div
                  className={`flex items-center gap-2 rounded-xl px-4 py-3 mb-4 text-sm ${
                    feedback.type === "ok"
                      ? "bg-green-500/10 border border-green-500/30 text-green-400"
                      : "bg-red-500/10 border border-red-500/30 text-red-400"
                  }`}
                >
                  {feedback.type === "ok" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {tab === "manage" && (
                <div className="space-y-5">
                  <div className="space-y-2 border border-card-border rounded-xl p-4">
                    <h3 className="text-sm font-semibold">Update Metadata</h3>
                    <input
                      type="text"
                      placeholder="New title (optional)"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="New description (optional)"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Social links (optional)"
                      value={newSocials}
                      onChange={(e) => setNewSocials(e.target.value)}
                      className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                    />
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          const { updateCampaignMetadata } = await import("@/lib/soroban")
                          await updateCampaignMetadata(contractAddress!, address!, {
                            title: newTitle || undefined,
                            description: newDescription || undefined,
                            socials: newSocials || undefined,
                          })
                        }, "Campaign metadata updated on-chain.")
                      }
                    >
                      Save Metadata
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2 border border-card-border rounded-xl p-4">
                      <h3 className="text-sm font-semibold">Add Roadmap Item</h3>
                      <input
                        type="date"
                        value={roadmapDate}
                        onChange={(e) => setRoadmapDate(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Milestone description"
                        value={roadmapDesc}
                        onChange={(e) => setRoadmapDesc(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                      />
                      <Button
                        size="sm"
                        disabled={busy || !roadmapDesc.trim()}
                        onClick={() =>
                          runAction(async () => {
                            const { addCampaignRoadmapItem } = await import("@/lib/soroban")
                            await addCampaignRoadmapItem(
                              contractAddress!,
                              address!,
                              Math.floor(new Date(roadmapDate).getTime() / 1000),
                              roadmapDesc
                            )
                          }, "Roadmap item added.")
                        }
                      >
                        Add Roadmap
                      </Button>
                    </div>

                    <div className="space-y-2 border border-card-border rounded-xl p-4">
                      <h3 className="text-sm font-semibold">Stretch Goal & Pledges</h3>
                      <input
                        type="number"
                        min="1"
                        placeholder="Stretch goal (XLM)"
                        value={stretchGoalXlm}
                        onChange={(e) => setStretchGoalXlm(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={busy || !stretchGoalXlm}
                          onClick={() =>
                            runAction(async () => {
                              const { addCampaignStretchGoal } = await import("@/lib/soroban")
                              await addCampaignStretchGoal(contractAddress!, address!, stretchGoalXlm)
                            }, "Stretch goal added.")
                          }
                        >
                          Add Stretch
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            runAction(async () => {
                              const { collectCampaignPledges } = await import("@/lib/soroban")
                              await collectCampaignPledges(contractAddress!, address!)
                            }, "Pledges collected.")
                          }
                        >
                          Collect Pledges
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "milestones" && (
                <div className="space-y-4">
                  {loadingMilestones ? (
                    <div className="flex items-center gap-2 text-sm text-foreground/60 py-6">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading milestones...
                    </div>
                  ) : milestones.length === 0 ? (
                    <p className="text-sm text-foreground/60">
                      No milestone schedule proposed for this campaign yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {milestones.map((m) => (
                        <div
                          key={m.id}
                          className="border border-card-border rounded-xl p-4 space-y-2"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-sm">
                              #{m.id}: {m.description}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                              {m.status}
                            </span>
                          </div>
                          <p className="text-xs text-foreground/70">
                            Amount: {fromTokenUnits(m.amount)} XLM · Yes:{" "}
                            {fromTokenUnits(m.yes_weight)} · No: {fromTokenUnits(m.no_weight)}
                          </p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {m.status === "Pending" && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(async () => {
                                      const s = await import("@/lib/soroban")
                                      await s.voteOnMilestone(contractAddress!, address!, m.id, true)
                                    }, `Voted Approve on milestone #${m.id}.`)
                                  }
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(async () => {
                                      const s = await import("@/lib/soroban")
                                      await s.voteOnMilestone(contractAddress!, address!, m.id, false)
                                    }, `Voted Reject on milestone #${m.id}.`)
                                  }
                                >
                                  Reject
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(async () => {
                                      const s = await import("@/lib/soroban")
                                      await s.finalizeMilestoneVote(contractAddress!, address!, m.id)
                                    }, `Finalized vote on milestone #${m.id}.`)
                                  }
                                >
                                  Finalize
                                </Button>
                              </>
                            )}
                            {m.status === "Approved" && (
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  runAction(async () => {
                                    const s = await import("@/lib/soroban")
                                    await s.releaseMilestone(contractAddress!, address!, m.id)
                                  }, `Released milestone #${m.id} funds.`)
                                }
                              >
                                Release Funds
                              </Button>
                            )}
                            {m.status === "Rejected" && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  runAction(async () => {
                                    const s = await import("@/lib/soroban")
                                    await s.claimMilestoneRefund(contractAddress!, address!, m.id)
                                  }, `Claimed pro-rata refund for milestone #${m.id}.`)
                                }
                              >
                                Claim Refund
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && milestones.length === 0 && (
                    <div className="border border-card-border rounded-xl p-4 space-y-2">
                      <h3 className="text-sm font-semibold">Propose Milestone</h3>
                      <input
                        type="text"
                        placeholder="Milestone description"
                        value={proposeDesc}
                        onChange={(e) => setProposeDesc(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Milestone amount (XLM)"
                        value={proposeAmount}
                        onChange={(e) => setProposeAmount(e.target.value)}
                        className="w-full bg-background border border-card-border rounded-lg px-3 py-2 text-sm"
                      />
                      <Button
                        size="sm"
                        disabled={busy || !proposeDesc.trim() || !proposeAmount}
                        onClick={() =>
                          runAction(async () => {
                            const s = await import("@/lib/soroban")
                            await s.proposeCampaignMilestones(contractAddress!, address!, [
                              { description: proposeDesc, amountXlm: proposeAmount },
                            ])
                          }, "Milestone schedule proposed.")
                        }
                      >
                        Propose Schedule
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {tab === "nft" && (
                <div className="space-y-4 border border-card-border rounded-xl p-5 text-center">
                  <Award className="w-10 h-10 text-primary mx-auto" />
                  <h3 className="font-bold text-base">Backer Reward NFT</h3>
                  <p className="text-sm text-foreground/70">
                    {nftClaimed === true
                      ? "You have already received your reward NFT for this campaign."
                      : "If this campaign succeeded and configured an NFT contract, eligible contributors can claim their reward NFT here."}
                  </p>
                  <Button
                    disabled={busy || nftClaimed === true}
                    onClick={() =>
                      runAction(async () => {
                        const s = await import("@/lib/soroban")
                        await s.claimCampaignNft(contractAddress!, address!)
                        setNftClaimed(true)
                      }, "Reward NFT claimed!")
                    }
                  >
                    {nftClaimed === true ? "Already Claimed" : "Claim Backer NFT"}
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
