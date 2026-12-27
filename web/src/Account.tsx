import { useEffect, useState } from 'react';
import { apiFetch, authClient } from './auth';
import { ErrorMessage, Page, RowButton, RowDetail, Title } from './ui';

type ApiUser = { id: string; email: string; name: string; emailVerified: boolean };

export function Account() {
  const [user, setUser] = useState<ApiUser>();
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const response = await apiFetch('/api/me');
        if (!response.ok) throw new Error(`The API answered ${response.status}`);
        const user: ApiUser = await response.json();
        if (!ignore) setUser(user);
      } catch (e) {
        if (!ignore) setError(e instanceof Error ? e.message : 'Could not reach the API')
      }
    }
    
    void load()
    
    return () => {
      ignore = true;
    }
  }, [])

  return (
    <Page plain back={{ label: 'All courses', href: '#' }}>
      <Title>Account</Title>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {!user && !error && <p>Checking with the API…</p>}
      {user && (
        <dl className="grid gap-2">
          <RowDetail name="Name" detail={user.name} />
          <RowDetail name="Email" detail={user.email} />
          <RowDetail name="Email verified" detail={user.emailVerified ? 'Yes' : 'No'} />
        </dl>
      )}
      <div className="mt-4">
        <RowButton onClick={() => authClient.signOut()}>Sign out</RowButton>
      </div>
    </Page>
  )
}
