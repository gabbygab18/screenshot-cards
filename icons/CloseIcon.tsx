export function CloseIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.15 0 0 1.15 -1.8 -1.8)">
      <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.7391304347826089" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
    </svg>
  );
}
