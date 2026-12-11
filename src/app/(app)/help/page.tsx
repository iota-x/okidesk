import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, SectionLabel } from "@/components/ui";
import { IconRow } from "@/components/features/account/icon-ui";
import { HelpFaq, type Faq } from "@/components/features/account/help-faq";

export const metadata: Metadata = { title: "Help" };

const u = "font-bold text-ink underline underline-offset-2";

const FAQS: Faq[] = [
  {
    q: "How do I import my syllabus or timetable?",
    text: "import syllabus timetable paste upload pdf ics review dates calendar",
    a: (
      <>
        Open Calendar and choose Import. Paste text, upload a file or add a calendar link. Okidesk finds dates and shows each one for review. Nothing is added to your calendar until you accept it, and you can edit or skip any date.
      </>
    ),
  },
  {
    q: "How do scheduled submissions work?",
    text: "scheduled submissions schedule send submit reminder auto submit destination",
    a: (
      <>
        You pick a destination and a time, and Okidesk reminds you before it. It never submits for you. When the time comes you review the work and send it yourself, so nothing leaves your hands by accident. Past sends are listed in Submission history.
      </>
    ),
  },
  {
    q: "Who can see my journals?",
    text: "journals private shared share invite viewer editor privacy who can see",
    a: (
      <>
        Journals are private by default. Only the people you invite by email can open a shared journal, as viewers (read) or editors (read and write). You can remove someone or make the journal private again at any time. Private journals are never shown to anyone else.
      </>
    ),
  },
  {
    q: "What can the AI see?",
    text: "ai assistant gemini access files journals tone settings privacy data",
    a: (
      <>
        The AI only works with your own data, and only what you allow in <Link href="/ai/settings" className={u}>AI settings</Link>: your calendar and deadlines, and optionally your files and journals. It reads them when you ask it something. Your data is processed by Google Gemini to answer, and is not sold or used for ads. Switch files and journals off there at any time.
      </>
    ),
  },
  {
    q: "How do I install Okidesk or share things to it?",
    text: "install pwa app home screen share sheet share target phone android iphone chrome safari",
    a: (
      <>
        Okidesk installs from your browser. In Chrome or Edge, use the install icon in the address bar. On iPhone, open it in Safari and choose Share, then Add to Home Screen. Once installed on a supported browser such as Chrome on Android, Okidesk appears in your phone&apos;s share sheet, so you can send files and links straight to Resources. On iPhone the share sheet isn&apos;t supported yet; add files from Resources instead.
      </>
    ),
  },
  {
    q: "How do I connect a calendar?",
    text: "connect calendar google ics link connections sync",
    a: (
      <>
        Go to <Link href="/settings/connections" className={u}>Connected accounts</Link> and choose Add a connection. Google Calendar and any .ics link work today by pasting the calendar&apos;s link. Moodle, Canvas and Blackboard aren&apos;t connected directly yet: export their calendar as .ics and use Any calendar.
      </>
    ),
  },
  {
    q: "How do I change my email, phone or icon?",
    text: "change email phone icon name profile login",
    a: (
      <>
        Open <Link href="/profile" className={u}>Profile</Link>. Changing your login email sends a confirmation link to the new address, and your login stays the same until you open it. Your phone number is only kept on your profile, and no SMS is sent.
      </>
    ),
  },
  {
    q: "What happens to my sample term if I'm a guest?",
    text: "guest sample term account keep email password",
    a: <>Guest accounts include a sample term so you can try Okidesk. To keep it, add an email and password from Profile, and nothing is lost. Without one, the guest account only works on this browser.</>,
  },
  {
    q: "How do I delete my account?",
    text: "delete account remove data erase",
    a: (
      <>
        Go to <Link href="/settings/delete" className={u}>Settings, Delete account</Link>. It removes your account, calendar, journals, files, submissions and AI chats for good. This cannot be undone.
      </>
    ),
  },
];

export default function HelpPage() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader title="Help" back={{ href: "/profile", label: "Profile" }} />
      <div className="grid grid-cols-[1fr_540px] items-start gap-6">
        <HelpFaq faqs={FAQS} />
        <section aria-labelledby="stuck">
          <SectionLabel>
            <span id="stuck">Still stuck?</span>
          </SectionLabel>
          <div className="flex flex-col gap-2">
            <IconRow title="Contact us" meta="Email, terms and privacy" icon="Mail" href="/terms#contact" />
            <IconRow title="Send feedback" meta="Tell us what to improve" icon="MessageSquare" href="mailto:hello@okidesk.app?subject=Okidesk%20feedback" />
          </div>
        </section>
      </div>
    </div>
  );
}
