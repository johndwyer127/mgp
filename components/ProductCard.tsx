import { Product } from '@/lib/types'
import Image from 'next/image'

export default function ProductCard({ product }: { product: Product }) {
  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: product.currency || 'USD',
  }).format(product.price)

  return (
    <a
      href={product.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-col w-52 flex-shrink-0 group cursor-pointer"
    >
      <div className="relative w-full aspect-[2/3] overflow-hidden bg-wash">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.title}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-lo text-xs">
            No image
          </div>
        )}
      </div>
      <div className="px-0 pt-3 pb-4 flex flex-col gap-1">
        <span className="text-sm font-light text-hi tracking-wide">{formattedPrice}</span>
        <p className="text-[11px] text-mid line-clamp-2 leading-relaxed">{product.title}</p>
        {product.condition && (
          <span className="text-[10px] uppercase tracking-widest text-lo">{product.condition}</span>
        )}
      </div>
    </a>
  )
}
