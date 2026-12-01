import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SR Card Collection — สะสมการ์ดอนิเมะจิบิ 80 ใบ" },
      {
        name: "description",
        content:
          "เปิดการ์ดตัวละครอนิเมะสไตล์จิบิ 80 ใบ 6 ระดับความหาได้ยาก สะสม SR Point แลก Fragment ทำภารกิจ และไต่อันดับนักสะสม",
      },
      { property: "og:title", content: "SR Card Collection — สะสมการ์ดอนิเมะจิบิ" },
      {
        property: "og:description",
        content: "เกมสะสมการ์ดจิบิ 80 ใบ ระบบกาชา Fragment ภารกิจ และอันดับนักสะสม",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/home", replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) toast.error("เข้าสู่ระบบด้วย Google ไม่สำเร็จ");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) toast.success("สมัครสำเร็จ! ตรวจอีเมลเพื่อยืนยันบัญชี");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-10 left-8 h-40 w-40 rounded-full bg-primary/25 blur-3xl" />
        <div className="absolute right-6 bottom-16 h-52 w-52 rounded-full bg-gold/15 blur-3xl" />
      </div>

      <div className="animate-float mb-6 text-center">
        <p className="text-xs font-semibold tracking-[0.35em] text-gold/80">ANIME CHIBI COLLECTION</p>
        <h1 className="gold-text mt-2 text-4xl font-extrabold sm:text-5xl">SR CARD COLLECTION</h1>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          สะสมการ์ดตัวละครจิบิทั้ง 80 ใบ ตั้งแต่ R จนถึง MSR ในตำนาน
          เปิดฟรีทุกวัน ทำภารกิจ แลก Fragment และขึ้นอันดับนักสะสมระดับ Master
        </p>
      </div>

      <div className="panel z-10 w-full max-w-sm p-6">
        <div className="mb-4 flex gap-2 rounded-lg bg-background/40 p-1 text-sm">
          {(["in", "up"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-md py-2 font-semibold transition ${
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {m === "in" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
            </button>
          ))}
        </div>

        <Button onClick={google} variant="secondary" className="w-full font-semibold">
          เข้าสู่ระบบด้วย Google
        </Button>

        <div className="my-4 flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> หรือใช้อีเมล <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="space-y-3">
          <Input
            type="email"
            required
            placeholder="อีเมล"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            type="password"
            required
            minLength={6}
            placeholder="รหัสผ่าน"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" disabled={busy} className="w-full font-bold">
            {mode === "in" ? "เข้าสู่ระบบ" : "สร้างบัญชีนักสะสม"}
          </Button>
        </form>
      </div>

      <div className="mt-8 grid w-full max-w-sm grid-cols-3 gap-2 text-center text-[11px] text-muted-foreground">
        {[
          ["80", "การ์ดจิบิ"],
          ["6", "ระดับความหายาก"],
          ["3+3", "เปิดฟรี/วัน"],
        ].map(([a, b]) => (
          <div key={b} className="panel px-2 py-3">
            <p className="gold-text text-lg font-bold">{a}</p>
            <p>{b}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
