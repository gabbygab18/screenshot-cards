export function PlayIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <g transform="matrix(1.15 0 0 1.15 -1.8 -1.8)">
      <path d="M7 17.5L7 6.5Q7 4.5 8.71 5.53L17.79 10.97Q19.5 12 17.79 13.03L8.71 18.47Q7 19.5 7 17.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.7391304347826089" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
    </svg>
  );
}
