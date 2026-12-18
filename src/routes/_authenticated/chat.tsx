import { useState, useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getChatMessages, sendChatMessage } from "@/lib/game.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/Avatar";

export const Route = createFileRoute("/_authenticated/chat")({
  component: ChatPage,
});

function ChatPage() {
  const queryClient = useQueryClient();
  const getMessagesFn = useServerFn(getChatMessages);
  const sendMsgFn = useServerFn(sendChatMessage);
  const [inputMsg, setInputMsg] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["chat_messages"],
    queryFn: () => getMessagesFn(),
    refetchInterval: 3000,
  });

  const sendMutation = useMutation({
    mutationFn: (text: string) => sendMsgFn({ data: { message: text } }),
    onSuccess: () => {
      setInputMsg("");
      queryClient.invalidateQueries({ queryKey: ["chat_messages"] });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || sendMutation.isPending) return;
    sendMutation.mutate(inputMsg.trim());
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-md mx-auto p-2">
      <div className="flex items-center justify-between panel p-3 mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">💬</span>
          <h1 className="font-bold text-sm text-gold">แชทโลก (World Chat)</h1>
        </div>
        <Link to="/home" className="text-xs text-muted-foreground hover:text-foreground">
          ← กลับหน้าหลัก
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto panel p-3 space-y-3 mb-2">
        {isLoading && <div className="text-center text-xs text-muted-foreground py-4">กำลังโหลดข้อความ...</div>}
        {!isLoading && messages.length === 0 && (
          <div className="text-center text-xs text-muted-foreground py-8">ยังไม่มีข้อความ ทักทายทุกคนเป็นคนแรกเลย!</div>
        )}
        {messages.map((m: any) => (
          <div key={m.id} className="flex items-start gap-2 text-xs">
            <Avatar src={m.avatarUrl} alt={m.displayName} className="w-7 h-7 rounded-full shrink-0 border border-gold/30" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="font-semibold text-gold truncate max-w-[120px]">{m.displayName}</span>
                {m.masterBadge && <span title="ปรมาจารย์">🏅</span>}
                {m.firstFinisher && <span title="ผู้พิชิตคนแรก">👑</span>}
                <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                  {new Date(m.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <div className="bg-surface-2 p-2 rounded-lg text-foreground break-words">{m.message}</div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <Input
          value={inputMsg}
          onChange={(e) => setInputMsg(e.target.value)}
          placeholder="พิมพ์ข้อความถึงทุกคนในเซิร์ฟเวอร์..."
          maxLength={200}
          disabled={sendMutation.isPending}
          className="flex-1 bg-surface-2 text-xs"
        />
        <Button type="submit" disabled={!inputMsg.trim() || sendMutation.isPending} size="sm" className="bg-gold text-slate-950 font-bold px-4">
          {sendMutation.isPending ? "..." : "ส่ง"}
        </Button>
      </form>
    </div>
  );
}
