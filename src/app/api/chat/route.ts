import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

interface ChatContext {
  stepId: number;
  stepLabel: string;
  dayLabel: string;
  headline: string;
  summary: string;
  confidence: number;
  memoryCount: number;
  memoryNote: string;
  rootCausePlain: string;
  rootCauseTechnical: string;
  affectedServices: string[];
  sharedDependency: string;
  failedApproaches: { command: string; reason: string; blockedByMemory: boolean }[];
  runbookTitle?: string | null;
  recall?: { incidentId: string; similarity: number; blockedCommand: string; safeFixTitle: string } | null;
  fleetScan?: { service: string; status: string; finding: string }[] | null;
  metrics: { p99: string; errorRate: string; throughput: string };
  approved: boolean;
  fixApplied: boolean;
  fleetPatched: boolean;
}

function groundedAnswer(question: string, ctx: ChatContext): string {
  const q = question.toLowerCase().trim();

  if (/\b(hi|hello|hey|hii+|yo|good morning|good afternoon|good evening|greetings)\b/.test(q)) {
    return `Hi! I'm AegisOps Copilot. I can help you understand the current incident, what Hindsight remembers, whether a fix is safe, and what to scan next.\n\nCurrent step: ${ctx.stepLabel} (${ctx.dayLabel})\nConfidence: ${ctx.confidence}%\nMemory: ${ctx.memoryCount} memories\n\nAsk me something like: Why is checkout failing? or What does Hindsight recall?`;
  }

  if (q.includes('why') && (q.includes('fail') || q.includes('checkout') || q.includes('outage') || q.includes('happen'))) {
    return `What's happening (${ctx.dayLabel}): ${ctx.rootCausePlain}\n\nAffected: ${ctx.affectedServices.join(', ')}. Shared dependency: ${ctx.sharedDependency}.\n\nCurrent signals: p99 ${ctx.metrics.p99}, error rate ${ctx.metrics.errorRate}, throughput ${ctx.metrics.throughput}. Confidence is ${ctx.confidence}% (${ctx.memoryNote}).`;
  }

  if (q.includes('hindsight') || q.includes('recall') || q.includes('memory') || q.includes('remember')) {
    if (ctx.recall) {
      return `Hindsight recall (live context): Matched ${ctx.recall.incidentId} at ${ctx.recall.similarity}% similarity. It blocked ${ctx.recall.blockedCommand} and selected ${ctx.recall.safeFixTitle}.\n\nMemory bank count right now: ${ctx.memoryCount} memories. ${ctx.memoryNote}\n\n${ctx.approved ? 'The Day 1 fix was approved and retained for future recall.' : 'No new memory has been human-approved yet in this run.'}`;
    }
    return `Hindsight memory status: ${ctx.memoryNote}\n\nCurrent memory count: ${ctx.memoryCount}. ${ctx.stepId <= 2 ? 'This is a cold-start / approval phase - recall becomes visible on Day 14 (Step 3) once the Day 1 lesson is saved.' : 'No recall card is active for this step.'}`;
  }

  if (q.includes('root cause') || q.includes('explain') || q.includes('simple')) {
    return `Plain-English root cause: ${ctx.rootCausePlain}\n\nTechnical view: ${ctx.rootCauseTechnical}\n\nShared dependency: ${ctx.sharedDependency}.`;
  }

  if (q.includes('safe') || q.includes('fix') || q.includes('runbook') || q.includes('approve')) {
    const blocked = ctx.failedApproaches.length
      ? ctx.failedApproaches.map((f) => `- ${f.command} - ${f.reason}${f.blockedByMemory ? ' (blocked by memory)' : ''}`).join('\n')
      : '- No failed/dangerous attempts recorded in this step.';
    return `Proposed/verified fix: ${ctx.runbookTitle ?? 'No runbook selected yet.'}\n\nSafety check: The fix is safe when it targets the root cause (${ctx.sharedDependency} pool exhaustion/timeouts) instead of destructive resets. ${ctx.approved ? 'A human has approved the Day 1 lesson.' : 'Human approval is still required before saving to Hindsight memory.'}\n\nCommands to avoid:\n${blocked}`;
  }

  if (q.includes('scan') || q.includes('fleet') || q.includes('next') || q.includes('ledger') || q.includes('service')) {
    if (ctx.fleetScan && ctx.fleetScan.length) {
      const lines = ctx.fleetScan.map((s) => `- ${s.service} - ${s.status.toUpperCase()}: ${s.finding}`).join('\n');
      return `Fleet scan recommendation: prioritize any service still sharing ${ctx.sharedDependency} with the old pool settings.\n\n${lines}\n\n${ctx.fleetPatched ? 'Fleet patch has been applied in this simulation.' : 'Patch vulnerable services before the next traffic spike.'}`;
    }
    return `Next services to watch: any service sharing ${ctx.sharedDependency} (CheckoutService, PaymentWorker, LedgerSync). In this step, focus on stabilizing the active incident first; the proactive fleet scan becomes actionable in Step 4.`;
  }

  if (q.includes('status') || q.includes('summary') || q.includes('what now')) {
    return `Current step: ${ctx.stepLabel} (${ctx.dayLabel})\nHeadline: ${ctx.headline}\nConfidence: ${ctx.confidence}%\nMetrics: p99 ${ctx.metrics.p99}, error ${ctx.metrics.errorRate}, throughput ${ctx.metrics.throughput}\nMemory: ${ctx.memoryCount} memories - ${ctx.memoryNote}\n\nRecommended next action: ${ctx.stepId === 1 ? 'Move to Step 2 and review/approve the verified fix.' : ctx.stepId === 2 ? (ctx.approved ? 'Proceed to Day 14 to see recall in action.' : 'Approve & save the verified fix to Hindsight memory.') : ctx.stepId === 3 ? (ctx.fixApplied ? 'Proceed to Fleet Scan.' : 'Auto-apply the verified fix.') : (ctx.fleetPatched ? 'Reset demo or discuss the outcome.' : 'Patch vulnerable services.')}`;
  }

  return `I'm grounded to the current AegisOps simulation state (${ctx.stepLabel}, ${ctx.dayLabel}).\n\n- Issue: ${ctx.headline}\n- Root cause: ${ctx.rootCausePlain}\n- Confidence: ${ctx.confidence}% | Memory: ${ctx.memoryCount} memories\n- Signals: p99 ${ctx.metrics.p99}, error ${ctx.metrics.errorRate}, ${ctx.metrics.throughput}\n\nAsk me why it's failing, what Hindsight recalls, whether the fix is safe, or what to scan next.`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];
    const context: ChatContext = body?.context;
    const question = typeof body?.question === 'string' ? body.question : (messages.filter(m => m.role === 'user').slice(-1)[0]?.content ?? '');

    if (!question || !context) {
      return NextResponse.json({ error: 'question and context are required' }, { status: 400 });
    }

    const apiKey = process.env.NVIDIA_API_KEY;
    if (apiKey) {
      try {
        const client = new OpenAI({
          baseURL: 'https://integrate.api.nvidia.com/v1',
          apiKey,
        });
        const system = `You are AegisOps Copilot, an SRE incident assistant for FinVault Payments. Answer ONLY using the provided runtime context. Be concise, factual, and safe. Never invent memories, metrics, or actions not present in context. If something is unknown, say so. Use plain text only. Do not use asterisks or markdown bold symbols. Current context JSON:\n${JSON.stringify(context)}`;
        const completion = await client.chat.completions.create({
          model: 'nvidia/nemotron-3-super-120b-a12b',
          messages: [
            { role: 'system', content: system },
            ...messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: question },
          ],
          temperature: 0.2,
          max_tokens: 500,
        });
        const content = completion.choices[0]?.message?.content?.trim();
        if (content) {
          return NextResponse.json({ answer: content, mode: 'live-ai' });
        }
      } catch (err) {
        console.warn('[chat] LLM failed, falling back to grounded local mode:', err);
      }
    }

    const answer = groundedAnswer(question, context);
    return NextResponse.json({ answer, mode: 'grounded-local' });
  } catch (error) {
    console.error('[chat] error:', error);
    return NextResponse.json({ error: 'Chat failed' }, { status: 500 });
  }
}
