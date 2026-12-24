/** The first ends this dashboard's session only. The second is for a computer that others use too. */
export const SignOut = () => <form method="post" action="/auth/sign-out" style={{ display: "grid", gap: 8, justifyItems: "start" }}>
  <button type="submit" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }}>Sign out</button>
  <button type="submit" name="everywhere" value="1" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }}>Sign out of AccessLobby too</button>
</form>
