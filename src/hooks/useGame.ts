import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getState } from "@/lib/game.functions";

export function useGame() {
  const fn = useServerFn(getState);
  return useQuery({ queryKey: ["state"], queryFn: () => fn() });
}

export function useAction<TInput, TOutput>(
  fn: (opts: { data: TInput }) => Promise<TOutput>,
  opts?: { success?: (r: TOutput) => string; onDone?: (r: TOutput) => void },
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => fn({ data: input }),
    onSuccess: (r) => {
      if (opts?.success) toast.success(opts.success(r));
      opts?.onDone?.(r);
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
