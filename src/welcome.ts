import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import {repo} from './release'
import './welcome.css'

const copyButton = document.querySelector<HTMLButtonElement>('.shell-head button')
const command = document.querySelector('.shell code')?.textContent
const status = document.querySelector('.copy-status')
const releaseLabel = document.querySelector('.release-label')

if (copyButton && command && status && navigator.clipboard?.writeText) {
  copyButton.hidden = false
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(command)
      status.textContent = 'Copied'
    } catch {
      status.textContent = 'Select the command and copy it manually.'
    }
  })
}

if (releaseLabel) {
  fetch('https://api.github.com/repos/' + repo + '/releases/latest', {signal: AbortSignal.timeout(5000)})
    .then(response => response.ok ? response.json() : null)
    .then(release => {
      if (typeof release?.tag_name === 'string') releaseLabel.textContent = release.tag_name + ' · Windows release'
    })
    .catch(() => {})
}
