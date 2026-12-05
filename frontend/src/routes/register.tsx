import { createFileRoute } from '@tanstack/react-router'
import RegisterScreen from '../components/RegisterScreen'

export const Route = createFileRoute('/register')({
  component: RegisterScreen,
})
