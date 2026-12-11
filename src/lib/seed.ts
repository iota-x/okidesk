import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A fake sample term (made-up modules, tutors and briefs) so a new or guest
 * student can see how Okidesk works. Dates are relative to "now".
 */
export async function seedSampleTerm(supabase: SupabaseClient, userId: string) {
  const day = 86400000;
  const now = Date.now();
  const at = (days: number, hour: number, minute = 0) => {
    const d = new Date(now + days * day);
    d.setUTCHours(hour - 5, minute - 30, 0, 0); // hour given in IST
    return d.toISOString();
  };
  const mondayOffset = (() => {
    const wd = new Date(now).getUTCDay(); // 0 Sun
    return ((1 - wd + 7) % 7) - 7; // this week's Monday (past or today)
  })();

  const { data: mods } = await supabase
    .from("oki_modules")
    .insert([
      { user_id: userId, code: "DH201", name: "Design History", color: "rose", tutor: "Dr. Meera Iyer", tutor_email: "meera.iyer@example.edu", room: "B-204" },
      { user_id: userId, code: "UX210", name: "UX Studio", color: "teal", tutor: "Arjun Rao", tutor_email: "arjun.rao@example.edu", room: "Studio 3" },
      { user_id: userId, code: "RM220", name: "Research Methods", color: "indigo", tutor: "Prof. Kavya Sen", tutor_email: "kavya.sen@example.edu", room: "A-110" },
    ], { defaultToNull: false })
    .select("id,name");
  if (!mods) return;
  const [dh, ux, rm] = mods.map((m) => m.id);

  await supabase.from("oki_events").insert([
    { user_id: userId, module_id: dh, title: "Design History lecture", kind: "class", starts_at: at(mondayOffset, 10), ends_at: at(mondayOffset, 11, 30), location: "B-204", repeat: "weekly" },
    { user_id: userId, module_id: ux, title: "UX Studio crit", kind: "class", starts_at: at(mondayOffset + 1, 14), ends_at: at(mondayOffset + 1, 17), location: "Studio 3", repeat: "weekly" },
    { user_id: userId, module_id: rm, title: "Research Methods seminar", kind: "class", starts_at: at(mondayOffset + 3, 11), ends_at: at(mondayOffset + 3, 12), location: "A-110", repeat: "weekly" },
    { user_id: userId, module_id: rm, title: "Midterm exam", kind: "exam", starts_at: at(12, 10), ends_at: at(12, 12), location: "Exam Hall 2" },
    { user_id: userId, title: "Portfolio review day", kind: "event", starts_at: at(8, 15), ends_at: at(8, 17), location: "Atrium" },
  ], { defaultToNull: false });

  const { data: dls } = await supabase
    .from("oki_deadlines")
    .insert([
      { user_id: userId, module_id: dh, title: "Essay draft", due_at: at(2, 23), status: "doing", weight: "30%" },
      { user_id: userId, module_id: ux, title: "Prototype review", due_at: at(4, 23), status: "todo", weight: "40%" },
      { user_id: userId, module_id: ux, title: "Usability test report", due_at: at(11, 17), status: "todo", weight: "20%" },
      { user_id: userId, module_id: rm, title: "Literature review", due_at: at(18, 23, 59), status: "todo", weight: "25%" },
    ], { defaultToNull: false })
    .select("id,title");
  if (!dls) return;
  const byTitle = Object.fromEntries(dls.map((d) => [d.title, d.id]));

  await supabase.from("oki_briefs").insert([
    {
      user_id: userId, module_id: dh, deadline_id: byTitle["Essay draft"], title: "Essay brief: Modernism and the everyday object",
      body: "Write a 2,000-word essay on how one everyday object (a chair, a kettle, a typeface) reflects Modernist ideas.\n\nRequirements:\n- Choose one object designed between 1919 and 1960.\n- Use at least 6 academic sources, Harvard referencing.\n- Include 3 to 5 annotated images.\n- Submit a draft for formative feedback; the final essay is due four weeks later.\n\nAssessment: argument (40%), use of sources (30%), visual analysis (20%), presentation (10%).",
    },
    {
      user_id: userId, module_id: ux, deadline_id: byTitle["Prototype review"], title: "Prototype brief: Campus wayfinding",
      body: "Design and prototype a mobile flow that helps first-year students find rooms on campus.\n\nDeliverables:\n- Problem statement and 2 personas\n- Low-fi sketches of 3 alternatives\n- A clickable mid-fi prototype (Figma)\n- 5-minute walkthrough at the review\n\nBring the prototype link to the review session. Late work is capped at 40%.",
    },
  ], { defaultToNull: false });

  await supabase.from("oki_files").insert([
    { user_id: userId, module_id: dh, kind: "link", name: "Bauhaus reading list", url: "https://en.wikipedia.org/wiki/Bauhaus", text_content: "Reading list for the Modernism unit: Bauhaus, Wassily chair, Marianne Brandt teapot." },
    { user_id: userId, module_id: dh, deadline_id: byTitle["Essay draft"], kind: "note", name: "Essay outline", text_content: "Object: Marianne Brandt tea infuser (1924). Argument: form follows function vs. luxury object. Sources: Droste, Forty, Sparke." },
    { user_id: userId, module_id: ux, kind: "link", name: "Wayfinding prototype (Figma)", url: "https://www.figma.com/" },
    { user_id: userId, module_id: ux, kind: "note", name: "Usability test script", text_content: "Tasks: find room B-204 from the main gate; find the library; find the nearest printer. Measure time and errors." },
    { user_id: userId, module_id: rm, kind: "note", name: "Lecture 5 notes: sampling", text_content: "Sampling: probability (random, stratified, cluster) vs non-probability (convenience, purposive, snowball). Sample size depends on confidence level and margin of error." },
  ], { defaultToNull: false });

  await supabase.from("oki_journals").insert([
    {
      user_id: userId, module_id: ux, title: "Week 6 reflection", visibility: "private", owner_name: "You",
      content: [
        { id: "b1", type: "heading", text: "What went well" },
        { id: "b2", type: "text", text: "The crit on our wayfinding sketches was useful. Testing with two first-years showed the map view confused them." },
        { id: "b3", type: "checklist", items: [ { id: "c1", text: "Redo flow without the map", done: true }, { id: "c2", text: "Book a second test session", done: false } ] },
      ],
      plain_text: "What went well. The crit on our wayfinding sketches was useful. Testing with two first-years showed the map view confused them. Redo flow without the map. Book a second test session.",
    },
    {
      user_id: userId, module_id: dh, title: "Essay ideas", visibility: "private", owner_name: "You",
      content: [ { id: "b1", type: "text", text: "Thinking about the Brandt tea infuser: a luxury object made with industrial forms. Ask Dr. Iyer if that counts as everyday." } ],
      plain_text: "Thinking about the Brandt tea infuser: a luxury object made with industrial forms. Ask Dr. Iyer if that counts as everyday.",
    },
  ], { defaultToNull: false });

  const { data: dest } = await supabase
    .from("oki_destinations")
    .insert([{ user_id: userId, module_id: dh, kind: "drive", label: "Design History Drive folder", target: "https://drive.google.com/", instructions: "Upload as PDF named Surname_Essay.pdf" }])
    .select("id")
    .single();
  await supabase.from("oki_submissions").insert([
    { user_id: userId, deadline_id: byTitle["Essay draft"], destination_id: dest?.id ?? null, title: "Essay draft", status: "scheduled", scheduled_for: at(2, 20), remind_minutes: 30 },
  ], { defaultToNull: false });
}
