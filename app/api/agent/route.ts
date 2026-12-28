import type { AgentResponseView, AgentInputContent } from "@fal-ai/client";
import { fal, fail } from "../../../lib";

// Assignment key rules: only these image models, never video.
const TEXT_MODELS = ["fal-ai/flux/schnell", "fal-ai/flux/dev", "google/nano-banana-2.1", "openai/gpt-image-2"];
const EDIT_MODELS = ["google/nano-banana-2.1/edit", "openai/gpt-image-2/edit"];

// Send the browser only what it draws.
const view = (r: AgentResponseView) => ({
  id: r.id,
  conversation: r.fal.conversation_id,
  phase: r.fal.phase,
  status: r.status,
  text: r.output_text,
  error: r.error?.message,
  pending: r.pending_inputs,
  media: r.artifacts.map((a) => ({ id: a.id, type: a.media_type, files: a.files ?? [] })),
  steps: r.output.flatMap((o) => (o.type === "fal.operation" ? [{ id: o.id, name: o.name, status: o.status, error: o.error?.message }] : [])),
});

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const api = fal.agent.responses;
    if (b.action === "start") {
      const content: AgentInputContent[] = [{ type: "input_text", text: b.prompt }];
      if (b.attach?.artifact) content.push({ type: "fal.input_artifact", artifact_id: b.attach.artifact });
      else if (b.attach?.kind === "image") content.push({ type: "input_image", image_url: b.attach.url });
      else if (b.attach?.kind === "video") content.push({ type: "input_file", file_url: b.attach.url, mime_type: "video/mp4" });
      const model = TEXT_MODELS.includes(b.model) ? b.model : TEXT_MODELS[0];
      content.push({ type: "input_text", text: `I would like a still image. Please use ${model} to create it, or ${EDIT_MODELS[0]} if you are editing an image.` });
      // The same key on a retry never creates (or charges for) a second task.
      const r = await api.create({
        input: [{ role: "user", content }],
        conversation: b.conversation,
        // Nothing is generated until the user approves it.
        fal: { generation_settings_overrides: { reviewBeforeGenerating: true, preferredModels: { "text-to-image": model } } },
      }, { idempotencyKey: b.key });
      return Response.json(view(r));
    }
    if (b.action === "answer") await api.answer(b.id, b.input, { idempotencyKey: b.key });
    if (b.action === "cancel") await api.cancel(b.id);
    return Response.json(view(await api.retrieve(b.id)));
  } catch (e) {
    return fail(e);
  }
}
