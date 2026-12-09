"use client";

import React, { useState } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { OmniButton, OmniCard, OmniStateBanner, OmniTextField } from "@/components/omnifluid";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-[720px] space-y-8 px-4 py-12 md:px-8">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--omni-accent-contrast)]">
            Contact
          </p>
          <h1 className="font-display text-3xl font-extrabold">Get in touch</h1>
          <p className="text-sm text-[var(--omni-text-secondary)]">
            Questions about omniXperience architecture, privacy, or feedback.
          </p>
        </div>

        <OmniCard accent="violet">
          {submitted ? (
            <OmniStateBanner
              kind="success"
              title="Message prepared"
              description="Thank you. In local/self-hosted mode, please reach out directly via the project repository issues page."
              actionLabel="Send another"
              onAction={() => setSubmitted(false)}
            />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <OmniTextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
              <OmniTextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="contact-msg" className="text-xs font-medium text-[var(--omni-text-secondary)]">
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="omni-focus-ring rounded-[14px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3.5 text-sm text-[var(--omni-text-primary)]"
                />
              </div>
              <OmniButton type="submit" variant="primary">
                Send Message
              </OmniButton>
            </form>
          )}
        </OmniCard>
      </div>
    </PublicShell>
  );
}
