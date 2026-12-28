export function SparklesIcon({ size = 24, ...props }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
      <path d="M10 3Q11.12 8.88 17 10Q11.12 11.12 10 17Q8.88 11.12 3 10Q8.88 8.88 10 3ZM18 14Q18.56 16.94 21.5 17.5Q18.56 18.06 18 21Q17.44 18.06 14.5 17.5Q17.44 16.94 18 14Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
