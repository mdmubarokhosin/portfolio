"use client";

import { useState } from "react";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { dbPush } from "@/lib/db";

export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name || !form.email || !form.message) {
      setError("Please fill in your name, email and message.");
      return;
    }
    setSending(true);
    try {
      await dbPush("messages", {
        ...form,
        read: false,
        createdAt: Date.now(),
      });
      setDone(true);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (err) {
      setError("Could not send the message. Please try again later.");
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <i className="bi-check-circle-fill text-4xl text-emerald-500" />
        <p className="mt-3 font-semibold">Message sent successfully!</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Thank you for reaching out — I will get back to you soon.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="cf-name">Name *</Label>
          <Input
            id="cf-name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Your name"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cf-email">Email *</Label>
          <Input
            id="cf-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="cf-subject">Subject</Label>
        <Input
          id="cf-subject"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          placeholder="What is it about?"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="cf-message">Message *</Label>
        <Textarea
          id="cf-message"
          rows={5}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Tell me about your project..."
          required
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={sending} className="gap-2 w-full sm:w-auto">
        <Send className="size-4" />
        {sending ? "Sending..." : "Send Message"}
      </Button>
    </form>
  );
}
