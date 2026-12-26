import { fal, fail } from "../../../lib";

export async function POST(req: Request) {
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File) || !/^(image|video)\//.test(file.type) || file.size > 4_000_000)
      return Response.json({ error: "Choose an image or video under 4 MB, or paste a link." }, { status: 400 });
    return Response.json({ url: await fal.storage.upload(file), kind: file.type.split("/")[0] });
  } catch (e) {
    return fail(e);
  }
}
