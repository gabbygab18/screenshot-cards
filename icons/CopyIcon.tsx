export function CopyIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.06 0 0 1.06 -0.72 -0.72)">
      <path d="M11 8.5h7a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1 -2.5 2.5h-7a2.5 2.5 0 0 1 -2.5 -2.5v-7a2.5 2.5 0 0 1 2.5 -2.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" fill="none" stroke="currentColor" strokeWidth="1.8867924528301885" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
    </svg>
  );
}
