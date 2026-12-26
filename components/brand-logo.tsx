export function BrandLogo({ light = false }: { light?: boolean }) {
  return <img className="brand-logo" src={"/brand/goodrealty-" + (light ? "light" : "dark") + ".png"} alt="Good Realty" width="1600" height="261" />;
}
