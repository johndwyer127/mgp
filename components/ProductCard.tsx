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
      className="flex flex-col w-44 flex-shrink-0 rounded-sm group cursor-pointer"
    >
      <div className="relative w-full aspect-[2/3] overflow-hidden bg-gray-100">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.title}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
            No image
          </div>
        )}
      </div>
      <div className="px-3 pt-3 pb-4 flex flex-col gap-1.5">
        <p className="text-xs text-gray-900 line-clamp-2 leading-relaxed">
          {product.title}
        </p>
        <span className="text-xs font-light text-gray-900 tracking-wide">{formattedPrice}</span>
        {product.condition && (
          <span className="text-[10px] uppercase tracking-widest text-gray-400">{product.condition}</span>
        )}
      </div>
    </a>
  )
}
