import Image from 'next/image'

export function OrganizationLogo({ source }: { source: string | undefined }) {
  if (!source) return null
  return (
    <Image
      className="bo-organization-logo"
      src={source}
      width={64}
      height={64}
      unoptimized
      alt=""
    />
  )
}
