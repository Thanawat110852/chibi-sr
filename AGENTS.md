<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep premium-gacha draws in authenticated server functions and settle currency/rewards through database transactions, so client input cannot mint or spend currency.
- Settle Summoning Emblem purchases and claims through authenticated server functions and transactional database RPCs; keep choice generation and card selection validation server-side.
