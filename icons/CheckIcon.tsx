export function CheckIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.15 0 0 1.15 -1.8 -1.8)">
      <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="1.7391304347826089" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
    </svg>
  );
}
