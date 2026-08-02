import Image from "next/image";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand" aria-label="NexoraTech">
      <span className="brand-mark">
        <Image src="/nexora-mark.svg" alt="" width={34} height={34} priority />
      </span>
      {!compact && (
        <span className="brand-word">
          Nexora<span>Tech</span>
        </span>
      )}
    </span>
  );
}
