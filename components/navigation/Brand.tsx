import Link from "next/link";

export function BrandMark() {
  return (
    <svg
      viewBox="0 0 42 42"
      width="40"
      height="40"
      aria-hidden="true"
      fill="none"
    >
      <rect width="42" height="42" rx="12" fill="#214e3f" />
      <circle cx="29.8" cy="10.1" r="3.1" fill="#edb467" />
      <path
        d="m4.8 23 11.5-10.7L27.8 23h-4v7.4h-5v-5.6h-4.5v5.6h-5V23Z"
        fill="#fcf7e8"
      />
      <path d="m22.7 21.1 5.6-5.3 9.6 8.8h-3.6v6h-5v-7.2Z" fill="#a9c39c" />
      <path
        d="M8.5 33c5.4-1.7 10.8-1.6 16.7-.3 3.6.8 6.3.7 9.6-.2"
        stroke="#e4e9cc"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Brand() {
  return (
    <Link href="/" className="brand" aria-label="CIVITOWN, beranda">
      <BrandMark />
      <span>
        Civi<span>town</span>
      </span>
    </Link>
  );
}
