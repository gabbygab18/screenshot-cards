export function ScissorsIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.13 0 0 1.13 -1.56 -1.56)">
      <path d="M4 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM4 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z" fill="currentColor" stroke="currentColor" strokeWidth="1.7699115044247788" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8.6 8 20 17.5M8.6 16 20 6.5" fill="none" stroke="currentColor" strokeWidth="1.7699115044247788" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
    </svg>
  );
}
