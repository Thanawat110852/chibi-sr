import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useRef, useEffect } from "react";
import { getChatMessages, sendChatMessage } from "@/lib/game.functions";
import { useGame } from "@/hooks/useGame";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({
    meta: [
      { title: "แชทโลก — SR Card Collection" },
      { name: "description", content: "ห้องพูดคุยและแลกเปลี่ยนความคิดเห็นระหว่างนักสะสมการ์ด" },
      { property: "og:title", content: "แชทโลก" },
      { property: "og:description", content: "ห้องพูดคุยนักสะสมการ์ด" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { data: gameData } = useGame();
  const myId = gameData?.profile?.id;

  const getFn = useServerFn(getChatMessages);
  const sendFn = useServerFn(sendChatMessage);
  const qc = useQueryClient();

  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ดึงข้อความ และอัปเดตอัตโนมัติทุก 3 วินาที
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["chat_messages"],
    queryFn: () => getFn(),
    refetchInterval: 3000,
  });

  // เลื่อนลงล่างสุดอัตโนมัติเมื่อมีข้อความใหม่
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMutation = useMutation({
    mutationFn: (msg: string) => sendFn({ data: { message: msg } }),
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["chat_messages"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "ไม่สามารถส่งข้อความได้");
    },
  });

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed.length > 200) {
      toast.error("ข้อความยาวเกิน 200 ตัวอักษร");
      return;
    }
    sendMutation.mutate(trimmed);
  }

  return (
    <div className="flex h-[calc(100vh-140px)] flex-col space-y-3">
      {/* ส่วนหัวห้องแชท */}
      <div className="panel flex items-center justify-between p-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">💬</span>
          <div>
            <h1 className="text-base font-extrabold text-gold">ห้องแชทโลก</h1>
            <p className="text-[11px] text-muted-foreground">คุยสดกับเพื่อนนักสะสมทุกคน</p>
          </div>
        </div>
        <Link to="/home">
          <Button variant="outline" size="sm" className="h-8 text-xs">
            กลับ
          </Button>
        </Link>
      </div>

      {/* กล่องแสดงข้อความ */}
      <div className="panel flex-1 overflow-y-auto p-3 space-y-3">
        {isLoading && messages.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">กำลังโหลดข้อความ...</p>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            <p className="text-2xl mb-1">💭</p>
            ยังไม่มีข้อความ เริ่มทักทายเป็นคนแรกเลย!
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.userId === myId;
            const timeStr = new Date(m.createdAt).toLocaleTimeString("th-TH", {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={m.id}
                className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
              >
                {!isMe && <Avatar url={m.avatarUrl} name={m.displayName} size={32} />}

                <div className={`max-w-[75%] space-y-1 ${isMe ? "items-end text-right" : ""}`}>
                  {!isMe && (
                    <p className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                      {m.displayName}
                      {m.masterBadge && "🏅"}
                      {m.firstFinisher && "👑"}
                    </p>
                  )}

                  <div
                    className={`rounded-2xl px-3 py-2 text-xs break-words shadow-sm ${
                      isMe
                        ? "rounded-br-none bg-gold text-slate-950 font-medium"
                        : "rounded-bl-none bg-surface-2 text-foreground border border-gold/15"
                    }`}
                  >
                    {m.message}
                  </div>

                  <p className="text-[9px] text-muted-foreground px-1">{timeStr}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* ช่องพิมพ์ข้อความ */}
      <form onSubmit={handleSend} className="panel flex items-center gap-2 p-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="พิมพ์ข้อความถึงทุกคน... (สูงสุด 200 ตัว)"
          maxLength={200}
          className="h-10 text-xs bg-background/60"
          disabled={sendMutation.isPending}
        />
        <Button
          type="submit"
          disabled={!text.trim() || sendMutation.isPending}
          className="h-10 px-4 font-bold bg-gold text-slate-950 hover:bg-gold/90 shrink-0"
        >
          {sendMutation.isPending ? "..." : "ส่ง"}
        </Button>
      </form>
    </div>
  );
}

