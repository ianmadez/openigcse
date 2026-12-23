import Link from "next/link";
import { KeyRound, LogIn, MessageCircle } from "lucide-react";

import { Panel } from "@/components/ui/primitives";
import { getSetupState } from "@/lib/data/session";

type Notice = { title: string; body: string; href: string; action: string };

const SIGN_IN: Notice = {
  title: "Sign in to load the household",
  body: "This page shows your household's own records, so it needs the parent account. Sign in with the account that owns the household.",
  href: "/login",
  action: "Sign in",
};

/**
 * Shown when a page cannot read the household's rows with the session it has. The reason comes from
 * the session itself, so a parent account on a learner page is never told it has no household.
 */
export async function NeedsSignIn({ audience = "guardian" }: { audience?: "guardian" | "learner" }) {
  const state = await getSetupState();
  const notice = noticeFor(state, audience);
  const Icon = notice.href === "/pair" ? LogIn : notice.href === "/parent/messages" ? MessageCircle : KeyRound;

  return (
    <Panel title={notice.title}>
      <p className="max-w-[52ch] text-[0.9375rem] leading-relaxed text-secondary">{notice.body}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={notice.href} className="btn-primary pressable">
          <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
          {notice.action}
        </Link>

        {notice.href === "/pair" && (
          <Link href="/login" className="btn-secondary pressable">
            I am the guardian
          </Link>
        )}
      </div>
    </Panel>
  );
}

function noticeFor(state: Awaited<ReturnType<typeof getSetupState>>, audience: "guardian" | "learner"): Notice {
  if (state.status === "configured") {
    if (audience === "learner" && state.role !== "student") {
      return {
        title: "You are signed in as the parent",
        body: `This is ${state.learnerName.trim()}'s side of the conversation. Nothing is disconnected: read and answer the same messages from the parent area.`,
        href: "/parent/messages",
        action: "Open parent messages",
      };
    }
    if (audience === "guardian" && state.role === "student") {
      return {
        title: "This device is signed in as the learner",
        body: "The parent area needs the parent account. Open it on your own device, or sign in with that account here.",
        href: "/login",
        action: "Sign in as the parent",
      };
    }
    return SIGN_IN;
  }

  if (state.status === "unconfigured") {
    if (state.reason === "no-household" || state.reason === "no-learner") {
      return {
        title: state.reason === "no-learner" ? "This household has no learner yet" : "This account has no household yet",
        body: "The account is signed in, but setup is not finished. Open onboarding to complete it.",
        href: "/parent/onboarding",
        action: "Open onboarding",
      };
    }
    return {
      title: "The household could not be loaded",
      body: "The database did not answer. Nothing has been lost or disconnected; try again in a moment.",
      href: audience === "learner" ? "/today" : "/parent",
      action: "Try again",
    };
  }

  return audience === "learner"
    ? {
        title: "Pair this device",
        body: "This page reads the learner's own rows, so the device needs its pairing code first.",
        href: "/pair",
        action: "Pair this device",
      }
    : SIGN_IN;
}
