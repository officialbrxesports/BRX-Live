// Turns web addresses inside plain text into safe links.
export function Linkified({ text }: { text: string }) {
  return text.split(/((?:https?:\/\/|www\.)[^\s]+)/gi).map((part, index) => {
    if (index % 2 === 0) return part;
    const url = part.replace(/[.,!?)\]]+$/, '');
    return (
      <span key={index}>
        <a className="text-link" href={/^www\./i.test(url) ? `https://${url}` : url} target="_blank" rel="noopener noreferrer nofollow ugc">{url}</a>
        {part.slice(url.length)}
      </span>
    );
  });
}
