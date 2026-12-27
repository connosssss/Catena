import { useState, type FormEvent } from 'react';
import { authClient } from './auth';
import { ErrorMessage, Field, FieldButton, Page, RowButton, Title } from './ui';

export function SignIn() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<{ error: { message?: string } | null }>) {
    setBusy(true);
    setError('');
    
    try {
      const { error } = await action();
      if (error) setError(error.message || 'Something went wrong');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email'));
    const password = String(form.get('password'));
    void run(() => isSignUp ? authClient.signUp.email({ name: String(form.get('name')), email, password }) : authClient.signIn.email({ email, password }));
  }

  return (
    <Page plain>
      <Title>{isSignUp ? 'Create account' : 'Sign in'}</Title>
      <form className="grid gap-2" onSubmit={submit}>
        {isSignUp && <Field label="Name" name="name" autoComplete="name" required />}
        <Field label="Email" name="email" type="email" required />
        <Field
          label="Password"
          name="password"
          type="password"
          minLength={isSignUp ? 8 : undefined}
          required
        >
          <FieldButton disabled={busy}>
            <span className="px-3">{isSignUp ? 'Create account' : 'Sign in'}</span>
          </FieldButton>
        </Field>
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </form>
      <div className="mt-2 grid gap-2">
        <RowButton
          disabled={busy}
          onClick={() =>
            run(() =>
              authClient.signIn.social({
                provider: 'google',
                callbackURL: window.location.origin,
              }),
            )
          }
        >
          Continue with Google
        </RowButton>
        <RowButton
          onClick={() => {
            setIsSignUp(!isSignUp)
            setError('')
          }}
        >
          {isSignUp ? 'Sign in' : 'Create an account'}
        </RowButton>
      </div>
    </Page>
  )
}
