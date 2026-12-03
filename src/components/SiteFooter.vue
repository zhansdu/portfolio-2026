<template>
  <footer id="contact" class="footer padding">
    <CrackField :min="1" :max="3" />
    <div class="talk">
      <h2>{{ t('footer.talk') }}</h2>
      <ul>
        <li><a href="mailto:zhanzhaksilik@gmail.com">zhanzhaksilik@gmail.com</a></li>
        <li><a href="https://t.me/ZhanSDU" target="_blank" rel="noopener">telegram: @ZhanSDU</a></li>
        <li><a href="https://github.com/zhansdu" target="_blank" rel="noopener">github.com/zhansdu</a></li>
        <li><a href="/Zhan_Zhaksylyk_Resume.pdf" download>{{ t('footer.resume') }}</a></li>
      </ul>
    </div>
    <div class="bottom">
      <div>ZHANSDU</div>
      <div>{{ new Date().getFullYear() }}</div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import CrackField from './CrackField.vue'
const { t } = useI18n()
</script>

<style scoped>
.footer {
  position: relative;
  min-height: 70vh;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding-top: 14vh;
  padding-bottom: 90px; /* room for the rate tab */
  color: var(--darkwhite);
  background: linear-gradient(var(--purple), var(--darkpurple));
}
.talk,
.bottom {
  position: relative;
  z-index: 1;
}
.talk h2 {
  margin: 0 0 1.5rem;
  font-size: clamp(2rem, 6vw, 4rem);
  font-weight: 800;
  color: var(--white);
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 0.7rem;
  font-size: clamp(1rem, 2.2vw, 1.3rem);
}
a {
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: border-color 0.2s, color 0.2s;
}
a:hover {
  color: var(--white);
  border-color: var(--white);
}
.bottom {
  display: flex;
  justify-content: space-between;
  padding-top: 3rem;
}
</style>
