import { env } from 'cloudflare:workers'
import { chatGPTSignInPath, chatGPTSignOutPath, getChatGPTUser } from './chatgpt-auth'
import Parkside from '@/parking/src/main'
export const dynamic = 'force-dynamic'
export default async function Home() {
  const identity = await getChatGPTUser()
  const user = identity ? { name: identity.displayName, email: identity.email } : null
  return (
    <Parkside
      useSockets={env.PAYMENT_TRANSPORT !== 'stream'}
      initialTime={Date.now()}
      user={user}
      signIn={chatGPTSignInPath('/')}
      signOut={chatGPTSignOutPath('/')}
    />
  )
}
