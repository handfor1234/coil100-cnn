import { Link } from 'react-router-dom'
import { PageHead } from '../components/ui'

export default function NotFound() {
  return (
    <PageHead title="Aucun objet à cette adresse.">
      Cette page n’existe pas.{' '}
      <Link to="/" className="text-blue-ink underline underline-offset-2">
        Retour aux données
      </Link>
    </PageHead>
  )
}
