// Bundle every mimetype icon; Vite resolves each to its final asset URL.
const icons = import.meta.glob('@/assets/{mimetypes,places}/*.svg', {
  eager: true,
  query: '?url',
  import: 'default'
})

const iconUrl = (dir, name) => icons[`/src/assets/${dir}/${name}.svg`]

export default function(mimetype) {
  if (mimetype === 'folder')
    return iconUrl('places', 'folder')

  const svgname = mimetype.replaceAll('/', '-')
  return iconUrl('mimetypes', svgname) || iconUrl('mimetypes', 'unknown')
}
