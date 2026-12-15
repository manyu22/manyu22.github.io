---
layout: page
title: Categories
quote: When one has been threatened with a great injustice, one accepts a smaller as a favour.
quote_by: Jane Welsh Carlyle
permalink: /categories/
---
All the writing on this site, grouped by category.

{% for category in site.categories %}
<section class="cat-group">
  <h2>{{ category[0] }} <small>{{ category[1].size }}</small></h2>
  <div class="post-list">
  {% for post in category[1] %}{% include post-row.html post=post date_format='%b %Y' %}{% endfor %}
  </div>
</section>
{% endfor %}
