export const loadThemes = async () => (await fetch('js/themes/themes.json')).json();

export const themeLabel = (name) => {
    const words = name.replace(/([A-ZÁÉÍÓÚ])/g, ' $1').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
};
