export function DownloadIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.13 0 0 1.13 -1.56 -1.56)">
      <path d="M12 4v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 20h15" fill="none" stroke="currentColor" strokeWidth="1.7699115044247788" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
    </svg>
  );
}
