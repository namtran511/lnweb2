// The four original sections, in manuscript order.
const volumes = [
  ['Tin tức', 'Văn xuôi sau 1975'],
  ['Vẻ đẹp', 'Văn xuôi đương đại'],
  ['Màn ảnh', 'Từ trang văn đến phim'],
  ['Chân dung', 'Những người cầm bút']
]
const roman = ['I','II','III','IV']
const q = (s, node=document) => node.querySelector(s)
const qa = (s, node=document) => Array.from(node.querySelectorAll(s))
const gallery = q('.gallery')
const fourth = gallery.lastElementChild.cloneNode(true)
fourth.style.cssText = '--cover-color:#46513c'
// The embedded tech videos do not belong on the magazine covers.
qa('video', gallery).forEach(video=>video.remove())
q('video', fourth).remove()
gallery.append(fourth)
gallery.setAttribute('aria-label','Bốn chuyên mục')
q('.stage').setAttribute('aria-label','Diện mạo văn xuôi đương đại Việt Nam')
const cards = qa('.book-card')
cards.forEach((card, i) => {
  card.dataset.volume = i
  card.setAttribute('aria-label','Mở quyển ' + roman[i] + ' · '+issue.sections[i])
  card.style.setProperty('--cover','url("cover-'+(i+1)+'.webp")')
  q('.cover-kicker',card).textContent = 'Quyển '+roman[i]
  q('.cover-title',card).textContent = volumes[i][0]
  q('.cover-subtitle',card).textContent = volumes[i][1]
  q('.cover-footer',card).remove()
  q('.open-badge',card).textContent = 'Mở sách'
})
q('.hero-word').innerHTML = '<span>Văn xuôi</span><small>Đương đại Việt Nam</small>'
q('.hero-word').removeAttribute('aria-hidden')
q('.brand').innerHTML = '<img src="assets/mark.svg" alt="">Mạch Văn <small>Số 01</small>'
q('.brand').setAttribute('aria-label','Mạch Văn · Về tủ sách')
q('#detailScroll').setAttribute('aria-label','Nội dung bài viết')
q('#closeButton').setAttribute('aria-label','Đóng sách')
q('#menuLayer').setAttribute('aria-label','Điều hướng')
q('#menuButton').setAttribute('aria-label','Mở trình đơn')
document.title = 'Diện mạo văn xuôi đương đại Việt Nam'
qa('[data-toast]').forEach(el=>el.removeAttribute('data-toast'))

