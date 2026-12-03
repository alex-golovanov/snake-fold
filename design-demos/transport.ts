const paths = {
  begin: "M5 5v14 M19 5l-10 7 10 7z",
  prev: "m15 5-7 7 7 7",
  play: "m7 4 13 8-13 8z",
  pause: "M8 5v14 M16 5v14",
  next: "m9 5 7 7-7 7",
};

function glyph(action: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[action]}"/></svg>`;
}

export function foldTransport(inViewport = true) {
  function button(action: Exclude<keyof typeof paths, "pause">, label: string) {
    return `<button type="button" data-act="${action}" aria-label="${label}" title="${label}">${glyph(action)}</button>`;
  }
  return `<div class="fold-transport${inViewport ? " in-viewport" : ""}" role="group" aria-label="Fold playback">${button("begin", "Go to starting position")}${button("prev", "Previous fold")}${button("play", "Play folds")}${button("next", "Next fold")}</div>`;
}

export function updatePlayButton(
  button: HTMLButtonElement,
  playing: boolean,
  atEnd: boolean,
) {
  const label = playing ? "Pause folds" : atEnd ? "Replay folds" : "Play folds";
  if (button.title === label) return;
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = glyph(playing ? "pause" : "play");
}
